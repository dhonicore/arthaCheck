"""Tier 1 digital-document ingestion with coordinate-accurate text/tables.

Digital PDFs are parsed locally with PyMuPDF, with pdfplumber as a fallback.
No document text is sent anywhere from this module.
"""

from __future__ import annotations

from dataclasses import dataclass
from io import BytesIO

from app.schemas.ingestion import BoundingBox, FieldSource
from app.services.pii import scrub_pii


class MalformedDocument(Exception):
    """Raised for unreadable, empty or oversized documents."""


@dataclass(frozen=True)
class TextSpan:
    page: int
    text: str
    x0: float
    y0: float
    x1: float
    y1: float

    def box(self) -> BoundingBox:
        return BoundingBox(
            page=self.page,
            x=max(0.0, self.x0),
            y=max(0.0, self.y0),
            width=max(1.0, self.x1 - self.x0),
            height=max(1.0, self.y1 - self.y0),
            space="pdf_points",
        )


@dataclass(frozen=True)
class DocumentExtraction:
    text: str
    spans: tuple[TextSpan, ...]
    tier: str
    scrub_categories: tuple[str, ...]


def _validate_pdf(data: bytes, max_bytes: int) -> None:
    if not data:
        raise MalformedDocument("The document is empty.")
    if len(data) > max_bytes:
        raise MalformedDocument("The file exceeds the 10 MB limit.")
    if not data.lstrip()[:5] == b"%PDF-":
        raise MalformedDocument("This is not a readable PDF file.")


def _normalise(text: str) -> str:
    return " ".join(text.replace("\u2019", "'").split()).strip().lower()


def extract_digital_pdf(data: bytes, max_bytes: int = 10 * 1024 * 1024) -> DocumentExtraction:
    """Extract scrubbed text plus page/bounding-box spans from a digital PDF."""
    _validate_pdf(data, max_bytes)
    try:
        import pymupdf

        document = pymupdf.open(stream=data, filetype="pdf")
    except Exception as cause:  # noqa: BLE001 - surface a calm, typed failure
        raise MalformedDocument("This PDF could not be opened.") from cause

    spans: list[TextSpan] = []
    try:
        for page_number, page in enumerate(document, start=1):
            if page_number > 5:
                break
            content = page.get_text("dict")
            for block in content.get("blocks", []):
                if block.get("type") != 0:
                    continue
                for line in block.get("lines", []):
                    text = "".join(span.get("text", "") for span in line.get("spans", [])).strip()
                    if text and len(line.get("bbox", [])) == 4:
                        x0, y0, x1, y1 = line["bbox"]
                        spans.append(TextSpan(page_number, text, x0, y0, x1, y1))

            # Tables are included so fee/APR schedules stay searchable by clause.
            try:
                for table in page.find_tables().tables:
                    x0, y0, x1, y1 = table.bbox
                    for row in table.extract():
                        cells = [str(cell).strip() for cell in row if cell]
                        if cells:
                            spans.append(
                                TextSpan(page_number, " | ".join(cells), x0, y0, x1, y1)
                            )
            except Exception:  # noqa: BLE001 - tables are optional enrichment
                pass
    finally:
        document.close()

    if not spans:
        return _pdfplumber_fallback(data, max_bytes)

    scrubbed = [scrub_pii(span.text) for span in spans]
    text = "\n".join(item.text for item in scrubbed).strip()
    categories = tuple(dict.fromkeys(cat for item in scrubbed for cat in item.categories))
    if not text:
        raise MalformedDocument("No selectable text was found in this PDF.")
    clean_spans = tuple(
        TextSpan(span.page, item.text, span.x0, span.y0, span.x1, span.y1)
        for span, item in zip(spans, scrubbed)
    )
    return DocumentExtraction(text, clean_spans, "tier1_pymupdf", categories)


def _pdfplumber_fallback(data: bytes, max_bytes: int) -> DocumentExtraction:
    try:
        import pdfplumber

        with pdfplumber.open(BytesIO(data)) as pdf:
            spans: list[TextSpan] = []
            for page_number, page in enumerate(pdf.pages[:5], start=1):
                for word in page.extract_words():
                    text = str(word.get("text", "")).strip()
                    if text:
                        spans.append(
                            TextSpan(
                                page_number,
                                text,
                                float(word["x0"]),
                                float(word["top"]),
                                float(word["x1"]),
                                float(word["bottom"]),
                            )
                        )
    except Exception as cause:  # noqa: BLE001
        raise MalformedDocument("This PDF could not be read on the server.") from cause

    scrubbed = [scrub_pii(span.text) for span in spans]
    text = " ".join(item.text for item in scrubbed).strip()
    if not text:
        raise MalformedDocument("No selectable text was found in this PDF.")
    categories = tuple(dict.fromkeys(cat for item in scrubbed for cat in item.categories))
    clean_spans = tuple(
        TextSpan(span.page, item.text, span.x0, span.y0, span.x1, span.y1)
        for span, item in zip(spans, scrubbed)
    )
    return DocumentExtraction(text, clean_spans, "tier1_pdfplumber", categories)


def find_quote_source(spans: tuple[TextSpan, ...], quote: str) -> FieldSource:
    """Locate a clause quote in extracted spans; never invent coordinates."""
    wanted = _normalise(quote)
    if not wanted:
        return FieldSource(source_type="digital_pdf_text", quote=quote)
    matches = [span for span in spans if wanted in _normalise(span.text)]
    if not matches:
        return FieldSource(source_type="digital_pdf_text", quote=quote)
    first = matches[0]
    union = matches[0]
    for span in matches[1:]:
        if span.page != first.page:
            break
        union = TextSpan(
            first.page,
            union.text,
            min(union.x0, span.x0),
            min(union.y0, span.y0),
            max(union.x1, span.x1),
            max(union.y1, span.y1),
        )
    return FieldSource(
        source_type="digital_pdf_text",
        quote=quote,
        page=union.page,
        box=union.box(),
        coordinate_reliable=True,
    )
