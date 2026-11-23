"""Lazy Supabase client.

M1 only wires the client; no tables or queries are introduced yet. Raw KFS
uploads must always auto-delete, and only anonymized benchmarks, hardcoded
scheme rules and optional session snapshots may be stored (product spec §4).
"""

from supabase import Client, create_client

from app.core.config import get_settings


def supabase_configured() -> bool:
    settings = get_settings()
    return bool(settings.supabase_url and settings.supabase_key)


def get_supabase_client() -> Client:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_key:
        raise RuntimeError(
            "Supabase is not configured. Set SUPABASE_URL and SUPABASE_KEY "
            "(see backend/.env.example); the M1 health endpoint does not require it."
        )
    return create_client(settings.supabase_url, settings.supabase_key)
