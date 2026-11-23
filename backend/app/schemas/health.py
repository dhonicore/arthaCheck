from datetime import datetime

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    """Pydantic-validated response for the M1 health endpoints."""

    status: str = "ok"
    service: str = "arthacheck-api"
    time: datetime = Field(description="UTC timestamp of the health check")
    version: str = "0.1.0"
