"""Vercel ASGI entry point. Static assets are served separately by Vercel."""
import os

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError


def configured():
    try:
        url = make_url(os.getenv("DATABASE_URL", ""))
    except (ArgumentError, ValueError):
        return False
    return url.drivername in {"postgres", "postgresql", "postgresql+psycopg"}


if configured():
    os.environ["SECURE_COOKIE"] = "true"
    os.environ["LOCAL_MAILBOX"] = "0"
    if os.getenv("VERCEL_PROJECT_PRODUCTION_URL"):
        os.environ.setdefault(
            "ORIGIN", "https://" + os.environ["VERCEL_PROJECT_PRODUCTION_URL"]
        )
    from app.main import app
elif not os.environ.get("DATABASE_URL"):
    # Guest-only sandbox. Never accept account credentials into ephemeral storage.
    import tempfile
    from sqlalchemy.orm import Session

    os.environ["DATABASE_URL"] = "sqlite:///" + tempfile.mkdtemp() + "/guest.db"
    os.environ["SECURE_COOKIE"] = "true"
    for key in ("LOCAL_MAILBOX", "SMTP_HOST", "REDIS_URL", "AI_WORKSPACES",
                "AWS_WORKSPACE_ROLES", "GITHUB_REPOSITORIES", "GITHUB_RELEASES"):
        os.environ.pop(key, None)
    from app.db import engine, meta, seed_roles
    from app.main import app

    meta.create_all(engine)
    with Session(engine) as db:
        seed_roles(db)
        db.commit()

    # Block account routes before FastAPI dispatch, including slash aliases.
    @app.middleware("http")
    async def guest_only(request, call_next):
        path = request.url.path.rstrip("/")
        if path == "/api/v1/health":
            return JSONResponse({"status": "demo-only", "storage": "temporary"},
                                status_code=503, headers={"Cache-Control": "no-store"})
        if path.startswith("/api/v1/auth/") and path not in {
            "/api/v1/auth/session", "/api/v1/auth/demo", "/api/v1/auth/logout"
        }:
            return JSONResponse({"detail": "Account access is unavailable. Open the temporary guest demo."},
                                status_code=503, headers={"Cache-Control": "no-store"})
        response = await call_next(request)
        response.headers["X-Opervia-Storage"] = "temporary"
        return response
else:
    # Fail closed without importing the local SQLite fallback or logging credentials.
    app = FastAPI(openapi_url=None)

    @app.api_route("/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
    def unavailable():
        return JSONResponse(
            {"detail": "PostgreSQL DATABASE_URL is missing or invalid. Configure it in Vercel and redeploy."},
            status_code=503,
            headers={"Cache-Control": "no-store"},
        )
