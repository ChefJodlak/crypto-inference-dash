"""Aggregation across provider adapters.

Each provider's catalog is loaded concurrently and independently through the TTL
cache, so one slow/broken provider neither blocks nor fails the others (failure
isolation). The result is the normalized, filterable catalog the dashboard reads.
"""

from __future__ import annotations

import asyncio

from .cache import TTLCache
from .config import Settings
from .providers import ProviderAdapter
from .providers.base import ProviderError
from .schemas import InferenceModel, Offering, ProviderStatus, Region
from .normalize import REGIONS


class CatalogService:
    def __init__(self, adapters: list[ProviderAdapter], settings: Settings) -> None:
        self.adapters = adapters
        self.settings = settings
        self.offering_cache: TTLCache[list[Offering]] = TTLCache(settings.cache_ttl)
        self.model_cache: TTLCache[list[InferenceModel]] = TTLCache(settings.cache_ttl)

    # --- per-adapter loaders that never raise ---

    async def _adapter_offerings(
        self, adapter: ProviderAdapter
    ) -> tuple[list[Offering], ProviderStatus]:
        base = {"id": adapter.id, "name": adapter.name, "planes": list(adapter.planes)}
        if not adapter.configured:
            return [], ProviderStatus(**base, status="unconfigured")
        try:
            entry = await self.offering_cache.get(adapter.id, adapter.fetch_offerings)
        except ProviderError as exc:
            return [], ProviderStatus(**base, status="error", detail=str(exc))
        except Exception as exc:  # never let one provider break the marketplace
            return [], ProviderStatus(**base, status="error", detail=repr(exc))
        status = "degraded" if entry.stale else "healthy"
        return entry.value, ProviderStatus(
            **base, status=status, offerings=len(entry.value)
        )

    async def _adapter_models(
        self, adapter: ProviderAdapter
    ) -> tuple[list[InferenceModel], bool]:
        if not adapter.configured:
            return [], False
        try:
            entry = await self.model_cache.get(adapter.id, adapter.fetch_models)
        except Exception:
            return [], True
        return entry.value, entry.stale

    # --- public aggregation ---

    async def offerings(self) -> tuple[list[Offering], list[ProviderStatus], bool]:
        compute = [a for a in self.adapters if "compute" in a.planes]
        results = await asyncio.gather(*(self._adapter_offerings(a) for a in compute))
        offerings: list[Offering] = []
        statuses: list[ProviderStatus] = []
        stale = False
        for offs, status in results:
            offerings.extend(offs)
            statuses.append(status)
            if status.status == "degraded":
                stale = True
        return offerings, statuses, stale

    async def models(self) -> tuple[list[InferenceModel], bool]:
        inference = [a for a in self.adapters if "inference" in a.planes]
        results = await asyncio.gather(*(self._adapter_models(a) for a in inference))
        models: list[InferenceModel] = []
        stale = False
        for ms, s in results:
            models.extend(ms)
            stale = stale or s
        return models, stale

    async def provider_statuses(self) -> list[ProviderStatus]:
        _, statuses, _ = await self.offerings()
        # add inference-only providers (e.g. HuggingFace) for a complete picture
        seen = {s.id for s in statuses}
        for adapter in self.adapters:
            if adapter.id in seen or "inference" not in adapter.planes:
                continue
            ms, stale = await self._adapter_models(adapter)
            status = "unconfigured" if not adapter.configured else (
                "degraded" if stale else "healthy"
            )
            statuses.append(
                ProviderStatus(
                    id=adapter.id, name=adapter.name, planes=list(adapter.planes),
                    status=status, offerings=len(ms),
                )
            )
        return statuses

    async def regions(self) -> list[Region]:
        offerings, _, _ = await self.offerings()
        by_code: dict[str, set[str]] = {}
        for o in offerings:
            by_code.setdefault(o.region, set()).add(o.provider)
        out: list[Region] = []
        for code, providers in sorted(by_code.items()):
            label, country = REGIONS.get(code, (code.upper(), ""))
            out.append(Region(code=code, label=label, country=country,
                              providers=sorted(providers)))
        return out


# --- pure filter/sort helpers (used by the offerings router) ---


def filter_offerings(
    offerings: list[Offering],
    *,
    kind: str | None = None,
    region: str | None = None,
    provider: str | None = None,
    confidential: bool | None = None,
    arch: str | None = None,
    availability: str | None = None,
    min_vram: int | None = None,
    max_price: float | None = None,
    q: str | None = None,
) -> list[Offering]:
    items = offerings
    if kind and kind != "all":
        items = [o for o in items if o.kind == kind]
    if region:
        items = [o for o in items if o.region == region]
    if provider:
        items = [o for o in items if o.provider == provider]
    if confidential is not None:
        items = [o for o in items if o.confidential == confidential]
    if arch:
        items = [o for o in items if o.arch == arch]
    if availability:
        items = [o for o in items if o.availability == availability]
    if min_vram:
        items = [o for o in items if o.gpu and o.gpu.vram >= min_vram]
    if max_price is not None:
        items = [o for o in items if o.priceHr <= max_price]
    if q:
        needle = q.strip().lower()
        items = [
            o for o in items
            if needle in o.name.lower()
            or (o.gpu and needle in o.gpu.model.lower())
            or needle in o.region.lower()
            or needle in o.regionLabel.lower()
        ]
    return items


_AVAIL_RANK = {"in_stock": 0, "low": 1, "out_of_stock": 2}


def sort_offerings(offerings: list[Offering], sort: str) -> list[Offering]:
    items = list(offerings)
    if sort == "price-asc":
        items.sort(key=lambda o: o.priceHr)
    elif sort == "price-desc":
        items.sort(key=lambda o: o.priceHr, reverse=True)
    elif sort == "vram":
        items.sort(key=lambda o: (o.gpu.vram if o.gpu else 0), reverse=True)
    else:  # "popular": in-stock first, then cheaper first
        items.sort(key=lambda o: (_AVAIL_RANK.get(o.availability, 3), o.priceHr))
    return items
