"""Providers, regions and health."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from ..deps import get_catalog
from ..schemas import ProviderStatus, Region
from ..services import CatalogService

router = APIRouter(prefix="/v1", tags=["meta"])


@router.get("/providers", response_model=list[ProviderStatus])
async def list_providers(
    catalog: Annotated[CatalogService, Depends(get_catalog)],
) -> list[ProviderStatus]:
    return await catalog.provider_statuses()


@router.get("/regions", response_model=list[Region])
async def list_regions(
    catalog: Annotated[CatalogService, Depends(get_catalog)],
) -> list[Region]:
    return await catalog.regions()
