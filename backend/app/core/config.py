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

    # Optional in M1: reserved for anonymized benchmarks, scheme rules and
    # auto-deleting session snapshots (product spec §4).
    supabase_url: str | None = None
    supabase_key: str | None = None


@lru_cache
def get_settings() -> Settings:
    return Settings()
