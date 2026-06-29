"""Hetzner Cloud — VMs only (no GPU / no bare metal in the Cloud API).

Catalog comes from one rich call: GET /server_types carries spec + per-location
price. Availability lives in GET /datacenters (`server_types.available` = list of
orderable type ids per datacenter). Prices are {net, gross} decimal strings in
EUR → converted to USD for display.
"""

from __future__ import annotations

import asyncio

from .. import normalize as norm
from ..schemas import Offering
from .base import ProviderAdapter, ProviderError

BASE = "https://api.hetzner.cloud/v1"


class HetznerAdapter(ProviderAdapter):
    id = "hetzner"
    name = "Hetzner Cloud"
    planes = ("compute",)

    @property
    def configured(self) -> bool:
        return bool(self.settings.hetzner_token)

    @property
    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.settings.hetzner_token}"}

    async def fetch_offerings(self) -> list[Offering]:
        if not self.configured:
            return []

        server_types, datacenters, images = await asyncio.gather(
            self._get_json(f"{BASE}/server_types", headers=self._headers),
            self._get_json(f"{BASE}/datacenters", headers=self._headers),
            self._get_json(f"{BASE}/images", headers=self._headers,
                           params={"type": "system", "per_page": 50}),
        )

        # type_id -> set of location names where it is currently orderable
        available_at: dict[int, set[str]] = {}
        for dc in datacenters.get("datacenters", []):  # type: ignore[union-attr]
            loc = (dc.get("location") or {}).get("name")
            for tid in (dc.get("server_types") or {}).get("available", []):
                available_at.setdefault(tid, set()).add(loc)

        images_by_arch = self._images_by_arch(images)

        offerings: list[Offering] = []
        for st in server_types.get("server_types", []):  # type: ignore[union-attr]
            if st.get("deprecated"):
                continue
            offering = self._to_offering(st, available_at, images_by_arch)
            if offering is not None:
                offerings.append(offering)
        return offerings

    def _to_offering(self, st: dict, available_at: dict[int, set[str]],
                     images_by_arch: dict[str, list[str]]) -> Offering | None:
        prices = st.get("prices") or []
        if not prices:
            return None
        avail_locs = available_at.get(st["id"], set())

        # Prefer a location that actually has stock; otherwise the first priced one.
        chosen = next((p for p in prices if p.get("location") in avail_locs), prices[0])
        loc_name = chosen.get("location")
        code, label, country = norm.region(loc_name)

        eur_hour = float((chosen.get("price_hourly") or {}).get("gross") or 0.0)
        eur_month = float((chosen.get("price_monthly") or {}).get("gross") or 0.0)
        rate = self.settings.eur_usd

        arch = "arm" if st.get("architecture") == "arm" else "x86"
        disk_kind = "NVMe" if st.get("storage_type") == "local" else "Network"

        return Offering(
            id=f"htz_{st['name']}_{code}",
            provider=self.id,
            name=st.get("description") or st["name"].upper(),
            kind="vm",
            gpu=None,
            vcpu=int(st.get("cores") or 0),
            ram=norm.to_int_gb(st.get("memory")),
            disk=norm.format_disk_gb(st.get("disk") or 0, kind=disk_kind),
            region=code,
            regionLabel=label,
            country=country,
            arch=arch,
            confidential=False,
            priceHr=round(eur_hour * rate, 4),
            priceMonth=round(eur_month * rate, 2) if eur_month else None,
            currency="USD",
            availability="in_stock" if avail_locs else "out_of_stock",
            images=images_by_arch.get(arch, images_by_arch.get("x86", [])),
        )

    @staticmethod
    def _images_by_arch(images: object) -> dict[str, list[str]]:
        by_arch: dict[str, list[str]] = {"x86": [], "arm": []}
        for img in (images or {}).get("images", []) if isinstance(images, dict) else []:
            arch = "arm" if img.get("architecture") == "arm" else "x86"
            name = img.get("name")
            if name and len(by_arch[arch]) < 8:
                by_arch[arch].append(name)
        for arch in by_arch:
            if not by_arch[arch]:
                by_arch[arch] = ["ubuntu-24.04", "ubuntu-22.04", "debian-12"]
        return by_arch
