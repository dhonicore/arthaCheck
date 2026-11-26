from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-driven configuration. No secrets are committed."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "ArthaCheck API"
    api_prefix: str = "/api"
    environment: str = "dev"
    cors_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:3000", "http://localhost:5173"]
    )

    # Optional: reserved for anonymized benchmarks, scheme rules and
    # auto-deleting session snapshots (product spec §4).
    supabase_url: str | None = None
    supabase_key: str | None = None

    # M8 — Gemini is server-side only. No key is ever sent to the browser.
    gemini_api_key: str | None = None
    # gemini-2.5-flash is retired for some API keys (HTTP 404). Use an
    # available structured-output-capable model; override in .env if needed.
    gemini_model: str = "gemini-3.5-flash"
    gemini_timeout_seconds: float = 12.0
    max_upload_bytes: int = 10 * 1024 * 1024
    snapshot_ttl_minutes: int = 60

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
