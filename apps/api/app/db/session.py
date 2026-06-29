"""Async engine + session management.

The engine is created at startup only when DATABASE_URL is set, so the catalog
endpoints keep working with no database. Auth endpoints depend on `get_db`, which
returns 503 when the database isn't configured.
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

from .models import Base

_engine: AsyncEngine | None = None
_sessionmaker: async_sessionmaker[AsyncSession] | None = None


def normalize_url(database_url: str) -> tuple[str, dict]:
    """Adapt a standard libpq URL (e.g. Neon's) to SQLAlchemy + asyncpg.

    - force the asyncpg driver,
    - lift `sslmode`/`channel_binding` out of the query (asyncpg rejects them) and
      translate `sslmode` into an asyncpg `ssl` connect arg.
    Returns (url, connect_args).
    """
    parts = urlsplit(database_url)
    scheme = parts.scheme
    if scheme in ("postgres", "postgresql"):
        scheme = "postgresql+asyncpg"

    query = dict(parse_qsl(parts.query))
    connect_args: dict[str, object] = {}
    sslmode = query.pop("sslmode", None)
    query.pop("channel_binding", None)  # asyncpg negotiates this itself
    if scheme.endswith("asyncpg"):
        # asyncpg understands the libpq ssl mode strings on its `ssl` kwarg.
        connect_args["ssl"] = sslmode or ("require" if (parts.hostname or "").endswith(
            ("neon.tech", "amazonaws.com")
        ) else "prefer")

    url = urlunsplit((scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))
    return url, connect_args


def init_engine(database_url: str) -> None:
    global _engine, _sessionmaker
    url, connect_args = normalize_url(database_url)
    _engine = create_async_engine(
        url, pool_pre_ping=True, future=True, connect_args=connect_args
    )
    _sessionmaker = async_sessionmaker(_engine, expire_on_commit=False)


async def dispose_engine() -> None:
    global _engine, _sessionmaker
    if _engine is not None:
        await _engine.dispose()
    _engine = None
    _sessionmaker = None


def is_configured() -> bool:
    return _sessionmaker is not None


async def create_all() -> None:
    """Dev bootstrap — create the citext extension + all tables from the models.
    Production should apply db/schema.sql (which also installs updated_at triggers)."""
    if _engine is None:
        raise RuntimeError("engine not initialized")
    async with _engine.begin() as conn:
        await conn.exec_driver_sql("create extension if not exists citext")
        await conn.run_sync(Base.metadata.create_all)


async def get_db() -> AsyncIterator[AsyncSession]:
    if _sessionmaker is None:
        raise HTTPException(status_code=503, detail="database not configured (set DATABASE_URL)")
    async with _sessionmaker() as session:
        yield session
