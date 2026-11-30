"""Typed, privacy-safe inference telemetry.

These models carry only counts, timings, model names and failure reasons.
They never contain document text, quotes, PII or credentials: field names are
a fixed vocabulary (the nine extraction fields, four flag families) and all
free-text values are excluded by construction.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

AttemptOutcome = Literal[
    "ok",
    "timeout",
    "transport_error",
    "http_error",
    "empty_response",
    "invalid_output",
    "budget_denied",
    "deadline_exceeded",
]


class AttemptTelemetry(BaseModel):
    """One HTTP attempt against one fallback model."""

    model_config = ConfigDict(extra="ignore")

    model: str
    outcome: AttemptOutcome
    status_code: int | None = None
    elapsed_ms: float = 0.0


class InferenceTelemetry(BaseModel):
    """What the single bounded Gemini call cost and returned, in the abstract."""

    model_config = ConfigDict(extra="ignore")

    attempts: list[AttemptTelemetry] = Field(default_factory=list)
    model_used: str | None = None
    elapsed_ms: float = 0.0
    prompt_tokens: int | None = None
    completion_tokens: int | None = None
    total_tokens: int | None = None
    ai_fields_expected: int = 9
    ai_fields_received: int = 0
    missing_ai_fields: list[str] = Field(default_factory=list)
    fallback_reason: str | None = None


class PipelineTelemetry(BaseModel):
    """Per-stage timings and guardrail counters for one audit."""

    model_config = ConfigDict(extra="ignore")

    scrub_ms: float = 0.0
    extract_ms: float = 0.0
    deterministic_ms: float = 0.0
    ai_ms: float = 0.0
    merge_ms: float = 0.0
    ai_status: str = "semantic_unavailable"
    page_count: int | None = None
    missing_ai_fields: list[str] = Field(default_factory=list)
    rejected_unsupported_values: list[str] = Field(default_factory=list)
    invalid_pages_dropped: int = 0
    invalid_boxes_dropped: int = 0
    inference: InferenceTelemetry | None = None
