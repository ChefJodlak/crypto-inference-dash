"""Phala — confidential GPU + CVM (Intel TDX + NVIDIA CC), the TEE plane.

Phala has no clean SKU list: GPU availability and CPU instance types are
discovered via nodes / instance-type endpoints, and the adapter assembles
synthetic offerings from them. The REST surface (cloud-api.phala.network) is
beta and field names shift, so every access here is defensive: any parse failure
degrades that part to empty rather than failing the whole marketplace. All Phala
offerings are confidential (TEE) by definition; on-demand GPU carries a 24h
minimum (surfaced in the docs/data model, not the hourly display price).
"""

from __future__ import annotations

from .. import normalize as norm
from ..schemas import Gpu, Offering
from .base import ProviderAdapter, ProviderError


class PhalaAdapter(ProviderAdapter):
    id = "phala"
    name = "Phala"
    planes = ("compute", "inference")

    @property
    def configured(self) -> bool:
        return bool(self.settings.phala_api_key)

    @property
    def _headers(self) -> dict[str, str]:
        return {"X-API-Key": self.settings.phala_api_key or "", "Accept": "application/json"}

    async def fetch_offerings(self) -> list[Offering]:
        if not self.configured:
            return []
        base = self.settings.phala_base_url.rstrip("/")
        try:
            nodes = await self._get_json(f"{base}/cvms/list-nodes", headers=self._headers)
        except ProviderError:
            # Endpoint name varies across the beta; try the bare /nodes alias.
            try:
                nodes = await self._get_json(f"{base}/nodes", headers=self._headers)
            except ProviderError:
                return []
        return self._nodes_to_offerings(nodes)

    def _nodes_to_offerings(self, payload: object) -> list[Offering]:
        node_list = self._extract_list(payload, keys=("nodes", "data", "items"))
        offerings: list[Offering] = []
        seen: set[str] = set()
        for node in node_list:
            if not isinstance(node, dict):
                continue
            region_code = node.get("region") or node.get("location") or node.get("region_name")
            code, label, country = norm.region(str(region_code) if region_code else None)
            for gpu_spec in self._gpus(node):
                offering = self._gpu_offering(node, gpu_spec, code, label, country)
                if offering and offering.id not in seen:
                    seen.add(offering.id)
                    offerings.append(offering)
        return offerings

    def _gpu_offering(self, node, gpu_spec, code, label, country) -> Offering | None:
        raw_model = gpu_spec.get("model") or gpu_spec.get("name") or gpu_spec.get("gpu")
        model = norm.gpu_model(raw_model)
        if model == "GPU":
            return None
        available = gpu_spec.get("available", gpu_spec.get("free", 0))
        total = gpu_spec.get("total", gpu_spec.get("count", available))
        if total and available == 0:
            availability = "out_of_stock"
        elif isinstance(available, (int, float)) and available <= 2:
            availability = "low"
        else:
            availability = "in_stock"

        price = (
            gpu_spec.get("price_per_hour")
            or gpu_spec.get("hourly_price")
            or node.get("price_per_hour")
            or 0.0
        )
        return Offering(
            id=f"phala_{model.lower().replace(' ', '')}_{code}",
            provider=self.id,
            name=f"Confidential {model}",
            kind="gpu",
            gpu=Gpu(model=model, count=1, vram=norm.gpu_vram(model, gpu_spec.get("vram"))),
            vcpu=int(node.get("vcpu") or gpu_spec.get("vcpu") or 32),
            ram=norm.to_int_gb(node.get("memory") or gpu_spec.get("memory") or 256),
            disk="sealed NVMe",
            region=code,
            regionLabel=label,
            country=country,
            arch="x86",
            confidential=True,
            priceHr=round(float(price), 4),
            currency="USD",
            availability=availability,
            images=["docker-compose", "vllm"],
        )

    @staticmethod
    def _gpus(node: dict) -> list[dict]:
        gpus = node.get("gpus") or node.get("gpu") or node.get("gpu_types")
        if isinstance(gpus, list):
            return [g for g in gpus if isinstance(g, dict)]
        if isinstance(gpus, dict):
            return [gpus]
        if isinstance(gpus, str):  # e.g. "H200"
            return [{"model": gpus}]
        return []

    @staticmethod
    def _extract_list(payload: object, keys: tuple[str, ...]) -> list:
        if isinstance(payload, list):
            return payload
        if isinstance(payload, dict):
            for key in keys:
                if isinstance(payload.get(key), list):
                    return payload[key]
        return []
