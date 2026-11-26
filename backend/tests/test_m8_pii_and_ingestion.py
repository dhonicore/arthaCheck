"""M8 PII scrubber and Tier 1 coordinate extraction tests."""

from __future__ import annotations

from pathlib import Path

import pymupdf
import pytest

from app.services.ingestion import MalformedDocument, extract_digital_pdf, find_quote_source
from app.services.pii import scrub_pii

SAMPLE_PDF = Path(__file__).resolve().parents[2] / "web" / "public" / "sample-kfs.pdf"


def test_client_side_equivalent_scrubber_removes_all_required_pii() -> None:
    raw = (
        "Name: Aarav Sharma PAN: ABCDE1234F Aadhaar: 1234 5678 9012 "
        "Phone: +91 98765 43210 Account: 1234567890123456"
    )
    result = scrub_pii(raw)
    assert set(result.categories) == {"Name", "PAN", "Aadhaar", "Phone", "Account"}
    assert "ABCDE1234F" not in result.text
    assert "1234 5678 9012" not in result.text
    assert "98765 43210" not in result.text
    assert "1234567890123456" not in result.text
    assert result.performed is True


def test_scrubber_is_idempotent_for_clean_text() -> None:
    result = scrub_pii("Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000.")
    assert result.performed is False
    assert result.categories == ()
    assert scrub_pii(result.text).text == result.text


def test_tier1_pdf_extracts_coordinate_accurate_spans() -> None:
    extraction = extract_digital_pdf(SAMPLE_PDF.read_bytes())
    assert extraction.tier == "tier1_pymupdf"
    assert "Sanctioned amount" in extraction.text
    assert len(extraction.spans) >= 5
    assert all(span.page == 1 and span.x1 > span.x0 and span.y1 > span.y0 for span in extraction.spans)

    located = find_quote_source(extraction.spans, "Insurance")
    assert located.coordinate_reliable is True
    assert located.page == 1
    assert located.box is not None and located.box.width > 0 and located.box.height > 0


def test_pdf_without_quote_returns_no_invented_box() -> None:
    extraction = extract_digital_pdf(SAMPLE_PDF.read_bytes())
    located = find_quote_source(extraction.spans, "a clause that is not in this KFS")
    assert located.box is None
    assert located.coordinate_reliable is False


def test_malformed_and_scanned_pdfs_fail_gracefully(tmp_path: Path) -> None:
    with pytest.raises(MalformedDocument):
        extract_digital_pdf(b"not a pdf")
    document = pymupdf.open()
    page = document.new_page()
    page.insert_text((72, 72), "scanned image only")
    image = page.get_pixmap().tobytes("png")
    document.close()
    scanned = tmp_path / "scanned.pdf"
    scanned.write_bytes(image)
    with pytest.raises(MalformedDocument):
        extract_digital_pdf(scanned.read_bytes())
