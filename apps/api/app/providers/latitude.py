"""Latitude.sh — bare metal + GPU + VM plans (JSON:API).

Catalog merges GET /plans (bare metal / GPU) and GET /plans/virtual_machines.
Each plan carries `specs` (cpu/memory/drives/gpu), `features` (`sev` ⇒ confidential),
and `regions[]` each with `stock_level`, `locations.{available,in_stock}`, and
`pricing.{USD,BRL}.{hour,month,year}`. We emit one offering per (plan × region)
that is orderable, using that region's USD price.
"""

from __future__ import annotations

import asyncio

from .. import normalize as norm
from ..schemas import Gpu, Offering
from .base import ProviderAdapter, ProviderError

BASE = "https://api.latitude.sh"


class LatitudeAdapter(ProviderAdapter):
    id = "latitude"
    name = "Latitude.sh"
    planes = ("compute",)

    @property
    def configured(self) -> bool:
        return bool(self.settings.latitude_api_token)

    @property
    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.settings.latitude_api_token}",
            "API-Version": self.settings.latitude_api_version,
            "Accept": "application/json",
        }

    async def fetch_offerings(self) -> list[Offering]:
        if not self.configured:
            return []

        # VM plans live on a separate endpoint; tolerate it 404ing on some accounts.
        metal, vms = await asyncio.gather(
            self._get_json(f"{BASE}/plans", headers=self._headers),
            self._safe_vms(),
        )

        offerings: list[Offering] = []
        for plan in (metal or {}).get("data", []):
            offerings.extend(self._plan_to_offerings(plan, is_vm=False))
        for plan in (vms or {}).get("data", []):
            offerings.extend(self._plan_to_offerings(plan, is_vm=True))
        return offerings

    async def _safe_vms(self) -> object:
        try:
            return await self._get_json(f"{BASE}/plans/virtual_machines", headers=self._headers)
        except ProviderError:
            return {"data": []}

    def _plan_to_offerings(self, plan: dict, *, is_vm: bool) -> list[Offering]:
        attrs = plan.get("attributes") or {}
        slug = attrs.get("slug") or plan.get("id") or "plan"
        specs = attrs.get("specs") or {}
        features = attrs.get("features") or []

        cpu = specs.get("cpu") or {}
        vcpu = int((cpu.get("cores") or 0)) * int(cpu.get("count") or 1) or int(cpu.get("cores") or 0)
        ram = norm.to_int_gb((specs.get("memory") or {}).get("total"))
        disk = self._disk_label(specs.get("drives") or [])

        gpu_spec = specs.get("gpu") or {}
        gpu = None
        if gpu_spec and (gpu_spec.get("count") or 0) > 0:
            model = norm.gpu_model(gpu_spec.get("type"))
            gpu = Gpu(
                model=model,
                count=int(gpu_spec["count"]),
                vram=norm.gpu_vram(model, gpu_spec.get("vram_per_gpu")),
            )

        kind = "gpu" if gpu else ("vm" if is_vm else "bare_metal")
        confidential = "sev" in features

        out: list[Offering] = []
        for region in attrs.get("regions") or []:
            offering = self._region_offering(
                slug, attrs, region, kind, gpu, vcpu, ram, disk, confidential
            )
            if offering is not None:
                out.append(offering)
        return out

    def _region_offering(self, slug, attrs, region, kind, gpu, vcpu, ram, disk,
                         confidential) -> Offering | None:
        pricing = (region.get("pricing") or {}).get("USD") or {}
        hour = pricing.get("hour")
        if hour is None:
            return None  # not orderable in USD here

        locations = region.get("locations") or {}
        in_stock = locations.get("in_stock") or []
        available = locations.get("available") or []
        site = (in_stock or available or [region.get("name")])[0]
        code, label, country = norm.region(site)
        availability = norm.availability_from_stock(region.get("stock_level"))

        return Offering(
            id=f"lat_{slug}_{code}",
            provider=self.id,
            name=attrs.get("name") or slug,
            kind=kind,
            gpu=gpu,
            vcpu=vcpu,
            ram=ram,
            disk=disk,
            region=code,
            regionLabel=label,
            country=country,
            arch="x86",
            confidential=confidential,
            priceHr=round(float(hour), 4),
            priceMonth=round(float(pricing["month"]), 2) if pricing.get("month") else None,
            currency="USD",
            availability=availability,
            images=["ubuntu-24.04", "ubuntu-22.04", "debian-12"],
        )

    @staticmethod
    def _disk_label(drives: list[dict]) -> str:
        if not drives:
            return "—"
        d = drives[0]
        size_raw = d.get("size")  # e.g. "1.92TB" or a GB number
        if isinstance(size_raw, str) and size_raw.strip():
            label = size_raw.strip()
        else:
            label = norm.format_disk_gb(norm.to_int_gb(size_raw), kind=d.get("type") or "NVMe")
            return label
        kind = (d.get("type") or "NVMe").upper().replace("SSD", "SSD")
        count = int(d.get("count") or 1)
        return f"{count}× {label} {kind}" if count > 1 else f"{label} {kind}"
