from functools import lru_cache

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_LOCAL_ORIGIN_MARKERS = ("localhost", "127.0.0.1", "0.0.0.0")
_PRODUCTION_ENVIRONMENTS = {"prod", "production"}


class Settings(BaseSettings):
    """Environment-driven configuration. No secrets are committed."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "ArthaCheck API"
    api_prefix: str = "/api"
    environment: str = "dev"
    cors_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:3000", "http://localhost:5173"]
    )

    # Optional: anonymized benchmarks, scheme rules and auto-deleting session
    # snapshots. After RLS hardening, writes require the server-side secret
    # key; SUPABASE_KEY (publishable) is kept only as a local/dev fallback.
    supabase_url: str | None = None
    supabase_key: str | None = None
    supabase_service_role_key: str | None = None

    # M8 — Gemini is server-side only. No key is ever sent to the browser.
    gemini_api_key: str | None = None
    # Prefer the structured-output-capable lightweight model: on the live
    # endpoint it returns the same schema in ~2s instead of ~17s. Override in
    # .env when a deployment has access to a different available model.
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_timeout_seconds: float = 12.0
    max_upload_bytes: int = 10 * 1024 * 1024
    snapshot_ttl_minutes: int = 60

    # Production hardening. Defaults are generous enough for normal and test
    # traffic; they exist to bound abuse of the paid Gemini path and writes.
    audit_rate_limit_per_minute: int = 30
    data_write_rate_limit_per_minute: int = 120
    trust_proxy_headers: bool = True  # Render is the only public ingress.

    @property
    def is_production(self) -> bool:
        return self.environment.strip().lower() in _PRODUCTION_ENVIRONMENTS

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip())

    @property
    def supabase_secret_available(self) -> bool:
        return bool(
            self.supabase_service_role_key and self.supabase_service_role_key.strip()
        )

    @property
    def max_request_body_bytes(self) -> int:
        """Base64 expands bytes by ~4/3; leave room for JSON and text fields."""
        return self.max_upload_bytes * 2 + 64 * 1024

    @model_validator(mode="after")
    def validate_production_configuration(self) -> "Settings":
        if not self.is_production:
            return self
        local = [origin for origin in self.cors_origins if any(m in origin.lower() for m in _LOCAL_ORIGIN_MARKERS)]
        if local:
            raise ValueError(
                "CORS_ORIGINS contains local development origins in production: "
                + ", ".join(local)
            )
        if not self.cors_origins:
            raise ValueError("CORS_ORIGINS must list at least one production origin")
        if self.supabase_url and not self.supabase_secret_available:
            raise ValueError(
                "SUPABASE_SERVICE_ROLE_KEY is required in production: RLS blocks "
                "writes with the publishable key"
            )
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
