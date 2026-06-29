"""HuggingFace Inference Providers — the inference plane.

GET https://router.huggingface.co/v1/models is public and is the goldmine: per
model a `providers[]` array with `pricing.{input,output}` (USD / million tokens),
`context_length`, `supports_tools`, `first_token_latency_ms`, `throughput`,
`status`. Each (model, provider) becomes a route. Pass-through pricing.
"""

from __future__ import annotations

from ..schemas import InferenceModel, ModelRoute
from .base import ProviderAdapter

ROUTER = "https://router.huggingface.co/v1"


class HuggingFaceAdapter(ProviderAdapter):
    id = "huggingface"
    name = "Hugging Face"
    planes = ("inference",)

    @property
    def configured(self) -> bool:
        # The catalog is public; a token is optional (higher limits / billing).
        return True

    @property
    def _headers(self) -> dict[str, str]:
        headers: dict[str, str] = {"Accept": "application/json"}
        if self.settings.huggingface_token:
            headers["Authorization"] = f"Bearer {self.settings.huggingface_token}"
        if self.settings.hf_bill_to:
            headers["X-HF-Bill-To"] = self.settings.hf_bill_to
        return headers

    async def fetch_models(self) -> list[InferenceModel]:
        payload = await self._get_json(f"{ROUTER}/models", headers=self._headers)
        models: list[InferenceModel] = []
        for raw in (payload or {}).get("data", []) if isinstance(payload, dict) else []:
            model = self._to_model(raw)
            if model is not None:
                models.append(model)
        return models

    def _to_model(self, raw: dict) -> InferenceModel | None:
        model_id = raw.get("id")
        if not model_id:
            return None
        arch = raw.get("architecture") or {}
        modalities = list(
            dict.fromkeys(
                (arch.get("input_modalities") or []) + (arch.get("output_modalities") or [])
            )
        ) or ["text"]

        routes: list[ModelRoute] = []
        cheapest: float | None = None
        for p in raw.get("providers") or []:
            pricing = p.get("pricing") or {}
            p_in = pricing.get("input")
            p_out = pricing.get("output")
            if p_in is not None and (cheapest is None or p_in < cheapest):
                cheapest = float(p_in)
            routes.append(
                ModelRoute(
                    provider=p.get("provider") or "unknown",
                    status=p.get("status") or "unknown",
                    priceInputPerMtok=float(p_in) if p_in is not None else None,
                    priceOutputPerMtok=float(p_out) if p_out is not None else None,
                    contextLength=p.get("context_length"),
                    supportsTools=p.get("supports_tools"),
                    throughputTps=p.get("throughput"),
                    latencyMs=p.get("first_token_latency_ms"),
                    confidential=False,
                )
            )
        if not routes:
            return None

        author, _, short = model_id.partition("/")
        return InferenceModel(
            id=model_id,
            name=short or model_id,
            author=author or None,
            modalities=modalities,
            routes=routes,
            cheapestInputPerMtok=cheapest,
        )
