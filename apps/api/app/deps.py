"""Shared FastAPI dependencies."""

from __future__ import annotations

from fastapi import Request

from .services import CatalogService


def get_catalog(request: Request) -> CatalogService:
    return request.app.state.catalog
