"""Inference catalog — models routable across providers (HuggingFace, Phala)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from ..deps import get_catalog
from ..schemas import ModelList
from ..services import CatalogService

router = APIRouter(prefix="/v1", tags=["models"])


@router.get("/models", response_model=ModelList)
async def list_models(
    catalog: Annotated[CatalogService, Depends(get_catalog)],
    modality: Annotated[str | None, Query(description="e.g. text, image")] = None,
    supports_tools: bool | None = None,
    q: Annotated[str | None, Query(description="search id / name / author")] = None,
    sort: Annotated[str, Query(description="cheapest | name")] = "cheapest",
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> ModelList:
    models, stale = await catalog.models()

    if modality:
        m = modality.lower()
        models = [x for x in models if any(m == mod.lower() for mod in x.modalities)]
    if supports_tools is not None:
        models = [
            x for x in models
            if any(r.supportsTools is supports_tools for r in x.routes)
        ]
    if q:
        needle = q.strip().lower()
        models = [
            x for x in models
            if needle in x.id.lower() or needle in x.name.lower()
            or (x.author and needle in x.author.lower())
        ]

    if sort == "name":
        models.sort(key=lambda x: x.name.lower())
    else:  # cheapest input first; models without a price sink to the bottom
        models.sort(key=lambda x: (x.cheapestInputPerMtok is None,
                                   x.cheapestInputPerMtok or 0.0))

    models = models[:limit]
    return ModelList(data=models, count=len(models), stale=stale)
