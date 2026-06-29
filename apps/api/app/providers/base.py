"""Adapter interface shared by every provider."""

from __future__ import annotations

from abc import ABC

import httpx

from ..config import Settings
from ..schemas import InferenceModel, Offering


class ProviderError(Exception):
    """Raised by an adapter when a provider call fails in a way the aggregator
    should treat as that provider being degraded (the rest still serve)."""


class ProviderAdapter(ABC):
    id: str = "base"
    name: str = "Base"
    planes: tuple[str, ...] = ()

    def __init__(self, client: httpx.AsyncClient, settings: Settings) -> None:
        self.client = client
        self.settings = settings

    @property
    def configured(self) -> bool:
        """Whether this adapter has what it needs to call its provider."""
        return True

    async def fetch_offerings(self) -> list[Offering]:
        """Compute-plane catalog. Default: none."""
        return []

    async def fetch_models(self) -> list[InferenceModel]:
        """Inference-plane catalog. Default: none."""
        return []

    # --- shared HTTP helper ---

    async def _get_json(self, url: str, *, headers: dict[str, str] | None = None,
                        params: dict[str, object] | None = None) -> object:
        try:
            resp = await self.client.get(
                url, headers=headers, params=params, timeout=self.settings.request_timeout
            )
            resp.raise_for_status()
            return resp.json()
        except httpx.HTTPStatusError as exc:
            body = exc.response.text[:300]
            raise ProviderError(
                f"{self.name}: {exc.response.status_code} from {url} — {body}"
            ) from exc
        except httpx.HTTPError as exc:
            raise ProviderError(f"{self.name}: request to {url} failed — {exc}") from exc
