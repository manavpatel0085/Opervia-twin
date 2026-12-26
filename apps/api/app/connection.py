"""Resolve server-only PostgreSQL settings supplied by hosting integrations."""
import os
from sqlalchemy.engine import make_url


def connection_url():
    for name in ("DATABASE_URL", "POSTGRES_URL", "SUPABASE_DB_URL"):
        value = os.getenv(name, "").strip()
        if value:
            return value
    return ""


def private_schema(url):
    host = (make_url(url).host or "").lower()
    if host.endswith((".supabase.co", ".supabase.com")) or os.getenv("OPERVIA_PRIVATE_SCHEMA") == "1":
        return "opervia_private"
    return None
