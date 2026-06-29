"""Canonical response models.

Field names on `Offering` intentionally mirror the dashboard's `Offering` type in
`apps/web/src/lib/fleet.ts` (camelCase, `priceHr`, etc.) so the marketplace can
consume `GET /v1/offerings` as a drop-in replacement for the mock `CATALOG`.
Extra fields (`provider`, `regionLabel`, `priceMonth`, ...) are additive and
ignored by the existing TS type.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel

Kind = Literal["gpu", "bare_metal", "vm", "cvm"]
Availability = Literal["in_stock", "low", "out_of_stock"]
Arch = Literal["x86", "arm"]


class Gpu(BaseModel):
    model: str
    count: int
    vram: int  # GB per card


class Offering(BaseModel):
    id: str
    provider: str
    name: str
    kind: Kind
    gpu: Gpu | None = None
    vcpu: int
    ram: int  # GB
    disk: str
    region: str
    regionLabel: str
    country: str = ""
    arch: Arch
    confidential: bool
    priceHr: float  # display price, USD/hr
    priceMonth: float | None = None
    currency: str = "USD"
    availability: Availability
    images: list[str]


class ProviderStatus(BaseModel):
    id: str
    name: str
    planes: list[str]
    status: Literal["healthy", "degraded", "error", "unconfigured"]
    offerings: int = 0
    detail: str | None = None


class OfferingList(BaseModel):
    data: list[Offering]
    count: int
    stale: bool = False
    providers: list[ProviderStatus] = []


class Region(BaseModel):
    code: str
    label: str
    country: str = ""
    providers: list[str] = []


# --- inference plane ---


class ModelRoute(BaseModel):
    provider: str
    status: str
    priceInputPerMtok: float | None = None
    priceOutputPerMtok: float | None = None
    contextLength: int | None = None
    supportsTools: bool | None = None
    throughputTps: float | None = None
    latencyMs: float | None = None
    confidential: bool = False


class InferenceModel(BaseModel):
    id: str
    name: str
    author: str | None = None
    modalities: list[str]
    routes: list[ModelRoute]
    cheapestInputPerMtok: float | None = None


class ModelList(BaseModel):
    data: list[InferenceModel]
    count: int
    stale: bool = False
