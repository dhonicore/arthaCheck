"""Lazy Supabase client with a server-side secret key for writes.

Raw KFS uploads must always auto-delete, and only anonymized benchmarks,
hardcoded scheme rules and optional session snapshots may be stored
(product spec §4). The publishable key is read-only once RLS is applied;
production writes use SUPABASE_SERVICE_ROLE_KEY, which never reaches a browser.
"""

from supabase import Client, create_client

from app.core.config import get_settings


def supabase_configured() -> bool:
    settings = get_settings()
    key = settings.supabase_service_role_key or settings.supabase_key
    return bool(settings.supabase_url and key)


def get_supabase_client() -> Client:
    settings = get_settings()
    key = settings.supabase_service_role_key or settings.supabase_key
    if not settings.supabase_url or not key:
        raise RuntimeError(
            "Supabase is not configured. Set SUPABASE_URL and "
            "SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_KEY for local development "
            "only); the health endpoint does not require them."
        )
    return create_client(settings.supabase_url, key)
