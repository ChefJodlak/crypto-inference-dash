"""Marketplace catalog — the compute plane the dashboard reads."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query

from ..deps import get_catalog
from ..schemas import Kind, Offering, OfferingList
from ..services import CatalogService, filter_offerings, sort_offerings

router = APIRouter(prefix="/v1", tags=["offerings"])


@router.get("/offerings", response_model=OfferingList)
async def list_offerings(
    catalog: Annotated[CatalogService, Depends(get_catalog)],
    kind: Annotated[Kind | None, Query(description="gpu | bare_metal | vm | cvm")] = None,
    region: str | None = None,
    provider: str | None = None,
    confidential: bool | None = None,
    arch: Annotated[str | None, Query(description="x86 | arm")] = None,
    availability: str | None = None,
    min_vram: Annotated[int | None, Query(ge=0, description="GB, GPU offerings only")] = None,
    max_price: Annotated[float | None, Query(ge=0, description="max USD/hr")] = None,
    q: Annotated[str | None, Query(description="free-text search")] = None,
    sort: Annotated[str, Query(description="popular | price-asc | price-desc | vram")] = "popular",
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
) -> OfferingList:
    offerings, statuses, stale = await catalog.offerings()
    items = filter_offerings(
        offerings,
        kind=kind, region=region, provider=provider, confidential=confidential,
        arch=arch, availability=availability, min_vram=min_vram, max_price=max_price, q=q,
    )
    items = sort_offerings(items, sort)[:limit]
    return OfferingList(data=items, count=len(items), stale=stale, providers=statuses)


@router.get("/offerings/{offering_id}", response_model=Offering)
async def get_offering(
    offering_id: str,
    catalog: Annotated[CatalogService, Depends(get_catalog)],
) -> Offering:
    offerings, _, _ = await catalog.offerings()
    for o in offerings:
        if o.id == offering_id:
            return o
    raise HTTPException(status_code=404, detail=f"Offering {offering_id} not found")
