"""Merged audit orchestration: sanitize → extract → deterministic checks →
Gemini semantic audit → strict validation → finance from Python services.

No LLM ever performs arithmetic. Missing values stay null/verify; nothing is
fabricated. Uploaded bytes are held in memory only and never written to disk.
"""

from __future__ import annotations

import base64
import re
from dataclasses import dataclass

from app.schemas.finance import FinanceComputeRequest, FinanceComputeResponse, LoanInput, SchemeInput, SurvivalInput
from app.schemas.ingestion import (
    AuditRequest,
    AuditResponse,
    BoundingBox,
    ExtractedFieldSchema,
    ExtractedFieldsBundle,
    FieldSource,
    GeminiAuditOutput,
    OcrSpan,
    GeminiFlagOutput,
    RuleCheckSchema,
    ScrubSummary,
    SemanticFlagSchema,
)
from app.services.finance_service import compute_finance
from app.services.gemini import GeminiClient, GeminiUnavailable
from app.services.ingestion import DocumentExtraction, TextSpan, extract_digital_pdf
from app.services.pii import scrub_pii
from app.services.regulatory import deterministic_checks, deterministic_flags, merge_flags
from app.services.rounding import round_half_up

MONEY = re.compile(r"(?:Rs\.?|₹)\s*([\d,]+(?:\.\d+)?)", re.IGNORECASE)
CURRENCY_VALUE = re.compile(r"(?:rs\.?|₹|inr)\s*([\d,]+(?:\.\d+)?)", re.IGNORECASE)
NUMBER_TOKEN = re.compile(r"(\d[\d,]*(?:\.\d+)?)\s*(%)?")
PERCENT = re.compile(r"([\d.]+)\s*%")
FIELD_NAMES = (
    "principal", "emi", "tenure", "deductions", "processing_fee",
    "bundled_insurance", "stamp_duty", "other_charges", "advertised_rate",
)


def _normalise_text(value: str) -> str:
    return " ".join(value.replace("\u2019", "'").split()).strip().lower()


def find_ocr_box(spans: list[OcrSpan], quote: str) -> BoundingBox | None:
    """Locate a quoted clause in locally OCR'd word boxes (normalized 0-1)."""
    wanted = _normalise_text(quote)
    if not wanted or not spans:
        return None
    # The client sends OCR words in reading order; re-sorting by y scrambles
    # baselines and breaks multi-word clause matching.
    ordered = spans
    joined = _normalise_text(" ".join(span.text for span in ordered))
    index = joined.find(wanted)
    if index < 0:
        return None
    matched: list[OcrSpan] = []
    consumed = 0
    for span in ordered:
        text = _normalise_text(span.text)
        if not text:
            continue
        if consumed + len(text) <= index:
            consumed += len(text) + 1
            continue
        matched.append(span)
        consumed += len(text) + 1
        if consumed >= index + len(wanted):
            break
    if not matched:
        return None
    return BoundingBox(
        page=1,
        x=min(span.x for span in matched),
        y=min(span.y for span in matched),
        width=max(span.x + span.width for span in matched) - min(span.x for span in matched),
        height=max(span.y + span.height for span in matched) - min(span.y for span in matched),
        space="normalized",
    )


def _attach_ocr_boxes(
    fields: ExtractedFieldsBundle,
    flags: list[SemanticFlagSchema],
    ocr_spans: list[OcrSpan],
) -> None:
    """Fill scanned-image source boxes from local OCR, never from a guess."""
    if not ocr_spans:
        return
    sources = [
        getattr(fields, name).source
        for name in fields.model_fields
        if isinstance(getattr(fields, name), ExtractedFieldSchema)
    ] + [flag.source for flag in flags]
    for source in sources:
        if source is None or source.source_type != "redacted_image" or source.box is not None:
            continue
        if not source.quote:
            continue
        box = find_ocr_box(ocr_spans, source.quote)
        if box is not None:
            source.box = box
            source.coordinate_reliable = True


@dataclass(frozen=True)
class AuditOutcome:
    response: AuditResponse
    failure_reason: str | None


def _line_for(pattern: re.Pattern[str], text: str) -> str | None:
    for line in text.splitlines():
        if pattern.search(line):
            return line.strip()
    return None


def _amount(line: str | None, pattern: re.Pattern[str] = MONEY) -> int | None:
    if not line:
        return None
    match = pattern.search(line)
    if not match:
        return None
    try:
        return round_half_up(float(match.group(1).replace(",", "")))
    except ValueError:
        return None


def _labelled_value(
    text: str,
    label: str,
    value_pattern: re.Pattern[str] = MONEY,
) -> tuple[str | None, int | float | None]:
    """Read the first value tied to a label on its own line.

    Accepts common currency notations (Rs, ₹, INR or a bare figure), skips
    percentages shown in a label's parenthetical, and never crosses into the
    following labelled row. Paise are preserved instead of being rounded away.
    """
    for label_match in re.finditer(label, text, re.IGNORECASE):
        line_end = text.find("\n", label_match.end())
        if line_end < 0:
            line_end = len(text)
        tail = text[label_match.end():line_end]
        if value_pattern is MONEY:
            found = CURRENCY_VALUE.search(tail)
            if found is None:
                candidates = [m for m in NUMBER_TOKEN.finditer(tail) if not m.group(2)]
                first = candidates[0] if candidates else None
                if first is not None:
                    nonzero = next(
                        (m for m in candidates if float(m.group(1).replace(",", "")) > 0),
                        None,
                    )
                    found = nonzero or first
        else:
            found = value_pattern.search(tail)
        if found is None:
            continue
        raw = found.group(1).replace(",", "")
        try:
            number = float(raw)
        except ValueError:
            continue
        value: int | float = number if "." in raw else int(number)
        end = label_match.end() + found.end()
        quote = " ".join(text[label_match.start():end].split())
        return quote, value
    return None, None


def _source(quote: str | None, page: int | None, spans: tuple[TextSpan, ...], source_type: str) -> FieldSource:
    from app.services.ingestion import find_quote_source

    if quote and spans:
        located = find_quote_source(spans, quote)
        if located.box is not None:
            return located
    return FieldSource(
        source_type=source_type,  # type: ignore[arg-type]
        quote=quote,
        page=page,
        coordinate_reliable=False,
    )


def _field(
    value: int | float | None,
    quote: str | None,
    page: int | None,
    spans: tuple[TextSpan, ...],
    source_type: str,
    confidence: str = "verify",
) -> ExtractedFieldSchema:
    if value is None:
        confidence = "verify"
    return ExtractedFieldSchema(
        value=value,
        confidence=confidence,  # type: ignore[arg-type]
        source=_source(quote, page, spans, source_type),
    )


def _deterministic_fields(
    text: str,
    spans: tuple[TextSpan, ...],
    source_type: str,
) -> ExtractedFieldsBundle:
    high = "high" if source_type == "digital_pdf_text" and spans else "verify"
    principal_quote, principal = _labelled_value(text, r"(?:sanctioned amount|loan amount)")
    emi_quote, emi = _labelled_value(text, r"(?:monthly emi|\bemi\b)")
    tenure_quote, tenure = _labelled_value(
        text, r"(?:tenor|tenure)", re.compile(r"(\d+)\s*months?")
    )
    processing_quote, processing = _labelled_value(text, r"processing fee")
    insurance_quote, insurance = _labelled_value(text, r"insurance")
    stamp_quote, stamp = _labelled_value(text, r"(?:stamp duty|documentation)")
    other_quote, other = _labelled_value(text, r"(?:other charges|other fees)")
    rate_quote, advertised = _labelled_value(text, r"(?:rate of interest|interest rate)", PERCENT)

    from app.services.loan_math import gst_for

    deductions = None
    deductions_quote = processing_quote or insurance_quote
    if any(value is not None for value in (processing, insurance, stamp, other)):
        deductions = (processing or 0) + gst_for(int(processing or 0)) + (insurance or 0) + (stamp or 0) + (other or 0)
        for line in text.splitlines():
            if re.search(r"deduction|fees and charges", line, re.IGNORECASE) and _grounded_in_quote(deductions, line):
                deductions_quote = line.strip()
                break

    return ExtractedFieldsBundle(
        principal=_field(principal, principal_quote, None, spans, source_type, high),
        emi=_field(emi, emi_quote, None, spans, source_type, high),
        tenure=_field(tenure, tenure_quote, None, spans, source_type, high),
        deductions=_field(deductions, deductions_quote, None, spans, source_type, high),
        processing_fee=_field(processing, processing_quote, None, spans, source_type, high),
        bundled_insurance=_field(insurance, insurance_quote, None, spans, source_type, high),
        stamp_duty=_field(stamp, stamp_quote, None, spans, source_type, high),
        other_charges=_field(other, other_quote, None, spans, source_type, high),
        advertised_rate=_field(advertised, rate_quote, None, spans, source_type),
    )


def _grounded_in_quote(value: int | float | None, quote: str | None) -> bool:
    """A number is trustworthy only if its own cited text contains that number.

    Formatting varies (1,00,000 / 100000.00 / 15.00%), so compare numeric tokens
    rather than raw strings. Derived or combined figures fail this check.
    """
    if value is None:
        return True
    if not quote:
        return False
    tokens = (float(token.replace(",", "")) for token in re.findall(r"\d[\d,]*(?:\.\d+)?", quote))
    return any(abs(token - float(value)) < 0.011 for token in tokens)


def _merge_gemini_fields(
    base: ExtractedFieldsBundle,
    ai: GeminiAuditOutput | None,
    spans: tuple[TextSpan, ...],
    source_type: str,
) -> ExtractedFieldsBundle:
    if ai is None:
        return base
    updates: dict[str, ExtractedFieldSchema] = {}
    for name, output in ai.fields.items():
        quote = output.quote
        confidence = output.confidence
        if source_type == "digital_pdf_text" and spans and not quote:
            confidence = "verify"  # no source quote → cannot be high confidence
        if output.value is None or not _grounded_in_quote(output.value, quote):
            # A missing or ungrounded figure is never shown as confidently
            # extracted. A locally labelled figure may stand in, but still
            # needs a tap before it is treated as confirmed.
            local = getattr(base, name, None)
            if local is not None and local.value is not None and _grounded_in_quote(
                local.value, local.source.quote if local.source else None
            ):
                updates[name] = _field(
                    local.value, local.source.quote, output.page, spans, source_type, "verify"
                )
            else:
                updates[name] = _field(None, quote, output.page, spans, source_type, "verify")
            continue
        updates[name] = _field(output.value, quote, output.page, spans, source_type, confidence)
    return base.model_copy(update=updates)


def _reconcile_deductions(
    fields: ExtractedFieldsBundle,
    text: str,
) -> ExtractedFieldsBundle:
    """Reconcile deductions against disclosed fee line items and net disbursement.

    Deductions must equal the sum of disclosed one-time charges (processing fee +
    GST, insurance, stamp duty, other charges) and, when net disbursement is
    disclosed, principal minus net disbursement. A contradictory figure is never
    marked confident: it is replaced with the reconciled total and flagged for
    user confirmation so the math can never be built on a mismatched figure.
    """
    from app.services.loan_math import gst_for

    proc = fields.processing_fee.value
    if proc is None:
        return fields  # cannot build the disclosed-fee total
    expected_from_fees = (
        (proc or 0)
        + gst_for(int(proc or 0))
        + (fields.bundled_insurance.value or 0)
        + (fields.stamp_duty.value or 0)
        + (fields.other_charges.value or 0)
    )

    expected_from_net = None
    principal = fields.principal.value
    if principal is not None:
        _, net_disb = _labelled_value(text, r"net disburs(?:ed|al|ment)")
        if net_disb is not None:
            expected_from_net = principal - net_disb

    candidates = [c for c in (expected_from_fees, expected_from_net) if c is not None]
    if not candidates:
        return fields  # nothing authoritative to reconcile against

    current = fields.deductions.value
    if current is not None and any(abs(current - c) < 0.011 for c in candidates):
        return fields  # consistent with disclosed fees or net disbursement

    # Contradictory or missing: use the disclosed-fee total and require confirmation.
    return fields.model_copy(
        update={
            "deductions": fields.deductions.model_copy(
                update={"value": expected_from_fees, "confidence": "verify"}
            )
        }
    )


def _validated_impact(impact: int | None, quote: str) -> tuple[int | None, str]:
    if impact is None:
        return None, "verify from KFS"
    formatted = f"₹{impact:,}"
    if formatted not in quote and str(impact) not in quote.replace(",", ""):
        return None, "verify from KFS — quoted figure did not match"
    return impact, f"{formatted} quoted impact"


def _semantic_flags(
    ai: GeminiAuditOutput | None,
    spans: tuple[TextSpan, ...],
    source_type: str,
) -> list[SemanticFlagSchema]:
    if ai is None:
        return []
    flags: list[SemanticFlagSchema] = []
    for index, item in enumerate(ai.flags):
        impact, impact_label = _validated_impact(item.rupee_impact, item.clause_quote)
        box: BoundingBox | None = None
        from_spans = False
        located = _source(item.clause_quote, item.page, spans, source_type)
        if located.box is not None:
            box = located.box
            from_spans = True
        elif item.box is not None:
            box = BoundingBox(
                page=item.page or 1,
                x=item.box.x,
                y=item.box.y,
                width=item.box.width,
                height=item.box.height,
                space="normalized",
            )
        flags.append(
            SemanticFlagSchema(
                id=f"semantic-{item.family}-{index + 1}",
                family=item.family,
                severity=item.severity,
                # LLM findings are prompts to verify, never legal conclusions.
                status="potential",
                explanation=f"Semantic review: {item.explanation}",
                clause_quote=item.clause_quote,
                rupee_impact=impact,
                rupee_impact_label=impact_label,
                citation_id=item.citation_id,
                confidence=item.confidence,
                source=FieldSource(
                    source_type=source_type,
                    quote=item.clause_quote,
                    page=item.page,
                    box=box,
                    # Only PDF text coordinates are reliable; image boxes are approximate.
                    coordinate_reliable=from_spans,
                ),
                detection="gemini_semantic",
            )
        )
    return flags


def finance_from_fields(
    fields: ExtractedFieldsBundle,
    survival: SurvivalInput | None,
    scheme: SchemeInput | None,
) -> FinanceComputeResponse | None:
    principal = fields.principal.value
    emi = fields.emi.value
    tenure = fields.tenure.value
    deductions = fields.deductions.value
    if not all(isinstance(value, (int, float)) for value in (principal, emi, tenure, deductions)):
        return None
    if principal <= 0 or emi <= 0 or tenure <= 0 or deductions < 0:  # type: ignore[operator]
        return None

    default_survival = SurvivalInput(
        salary=40_000,
        expenses=24_000,
        existing_emis=3_000,
        new_emi=round_half_up(emi),  # type: ignore[arg-type]
        planned_savings=4_000,
        include_planned_savings=False,
    )
    request = FinanceComputeRequest(
        loan=LoanInput(
            principal=int(principal),  # type: ignore[arg-type]
            emi=round_half_up(emi),  # type: ignore[arg-type]
            tenure=int(tenure),  # type: ignore[arg-type]
            deductions=int(deductions),  # type: ignore[arg-type]
        ),
        survival=survival or default_survival,
        scheme=scheme,
    )
    finance = compute_finance(request)
    if scheme is not None and scheme.apr is None and finance.loan.true_apr is not None:
        request = request.model_copy(update={"scheme": scheme.model_copy(update={"apr": finance.loan.true_apr})})
        finance = compute_finance(request)
    return finance


def run_audit(
    request: AuditRequest,
    *,
    client: GeminiClient,
    pdf_bytes: bytes | None = None,
    survival: SurvivalInput | None = None,
    scheme: SchemeInput | None = None,
) -> AuditOutcome:
    """Build the merged audit response. Caller supplies the Gemini client."""
    scrubbing = scrub_pii(request.text)
    spans: tuple[TextSpan, ...] = ()
    extraction: DocumentExtraction | None = None
    source_type = request.source_type

    if pdf_bytes is not None:
        try:
            extraction = extract_digital_pdf(pdf_bytes)
            spans = extraction.spans
            source_type = "digital_pdf_text"
        except Exception:  # noqa: BLE001 - keep the sanitized text path usable
            extraction = None

    image_bytes: bytes | None = None
    if request.redacted_image_base64:
        try:
            image_bytes = base64.b64decode(request.redacted_image_base64, validate=True)
        except ValueError:
            image_bytes = None
            source_type = "pasted_text"

    fields = _deterministic_fields(scrubbing.text, spans, source_type)
    checks: list[RuleCheckSchema] = deterministic_checks(scrubbing.text)
    text_for_flags = extraction.text if extraction else scrubbing.text
    deterministic = deterministic_flags(
        text_for_flags,
        spans,
        principal=int(fields.principal.value or 0),
        emi=int(fields.emi.value or 0),
        source_type=source_type,
    )

    ai: GeminiAuditOutput | None = None
    ai_status = "semantic_unavailable"
    notes: list[str] = []
    if client.configured():
        try:
            ai = client.generate_audit(
                text_for_flags,
                image_bytes,
                request.image_mime_type if image_bytes else None,
            )
            ai_status = "semantic_complete"
        except GeminiUnavailable as failure:
            if failure.reason == "usage_limited":
                ai_status = "semantic_unavailable"
                notes.append("AI usage limit reached; deterministic checks still ran.")
            else:
                ai_status = "semantic_failed"
                notes.append(f"Semantic audit unavailable: {failure.reason}. Deterministic checks still ran.")
    else:
        notes.append("GEMINI_API_KEY is not configured; no semantic result was generated or simulated.")

    fields = _merge_gemini_fields(fields, ai, spans, source_type)
    fields = _reconcile_deductions(fields, scrubbing.text)
    semantic = _semantic_flags(ai, spans, source_type)
    flags = merge_flags(deterministic, semantic)
    _attach_ocr_boxes(fields, flags, request.ocr_spans)

    finance = finance_from_fields(fields, survival, scheme) if fields.math_ready else None
    categories = list(dict.fromkeys([*scrubbing.categories, *request.client_scrub_categories]))
    if extraction:
        categories = list(dict.fromkeys([*categories, *extraction.scrub_categories]))

    tier = (
        "tier2_gemini_vision"
        if source_type == "redacted_image"
        else "tier1_pymupdf"
        if extraction and extraction.tier == "tier1_pymupdf"
        else "tier1_pdfplumber"
        if extraction
        else "text"
    )

    response = AuditResponse(
        source_label=request.source_label,
        source_type=source_type,
        ingestion_tier=tier,  # type: ignore[arg-type]
        fields=fields,
        semantic_flags=semantic,
        deterministic_checks=checks,
        flags=flags,
        needs_verification=fields.needs_verification,
        math_ready=fields.math_ready,
        finance=finance,
        pii_scrub=ScrubSummary(
            performed=True,
            categories=categories,
            note="A regex PII pass ran locally in the browser and again on the server before any AI request.",
        ),
        ai_status=ai_status,  # type: ignore[arg-type]
        notes=notes,
    )
    return AuditOutcome(response, None if ai_status == "semantic_complete" else ai_status)
