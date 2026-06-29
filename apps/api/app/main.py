"""Obscura marketplace API — FastAPI entrypoint.

One read surface over four providers and two planes:
  • compute   (Latitude, Hetzner, Phala)  → GET /v1/offerings
  • inference (HuggingFace, Phala)         → GET /v1/models

Catalogs are fetched live from each provider, normalized to one shape, and cached
(no provider has catalog webhooks). Providers without credentials are skipped, not
fatal; with no compute provider configured a sample catalog is served so the
dashboard renders immediately.
"""

from __future__ import annotations

from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import __version__
from .config import get_settings
from .db import session as db
from .providers import build_adapters
from .routers import account, meta, models, offerings
from .services import CatalogService


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    client = httpx.AsyncClient(
        timeout=settings.request_timeout,
        headers={"User-Agent": f"obscura-api/{__version__}"},
        limits=httpx.Limits(max_connections=50, max_keepalive_connections=20),
    )
    adapters = build_adapters(client, settings)
    app.state.catalog = CatalogService(adapters, settings)
    app.state.http = client

    if settings.database_url:
        db.init_engine(settings.database_url)
        if settings.db_auto_create:
            await db.create_all()
    try:
        yield
    finally:
        await client.aclose()
        await db.dispose_engine()


app = FastAPI(
    title="Obscura Marketplace API",
    version=__version__,
    summary="Normalized multi-provider infra catalog for the Obscura dashboard.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(offerings.router)
app.include_router(models.router)
app.include_router(meta.router)
app.include_router(account.router)


@app.get("/healthz", tags=["meta"])
async def healthz() -> dict[str, object]:
    settings = get_settings()
    return {
        "status": "ok",
        "version": __version__,
        "demo_catalog": settings.demo_enabled,
        "compute_providers_configured": settings.compute_providers_configured,
        "database_configured": bool(settings.database_url),
        "privy_configured": settings.privy_configured,
        "auth_dev_mode": settings.auth_dev_enabled,
    }


@app.get("/", include_in_schema=False)
async def root() -> dict[str, str]:
    return {"service": "obscura-api", "docs": "/docs", "marketplace": "/v1/offerings"}
