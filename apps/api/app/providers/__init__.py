"""Provider adapters — one module per integration."""

from __future__ import annotations

import httpx

from ..config import Settings
from .base import ProviderAdapter
from .demo import DemoAdapter
from .hetzner import HetznerAdapter
from .huggingface import HuggingFaceAdapter
from .latitude import LatitudeAdapter
from .phala import PhalaAdapter


def build_adapters(client: httpx.AsyncClient, settings: Settings) -> list[ProviderAdapter]:
    """Instantiate every adapter. Unconfigured ones stay in the list but report
    `configured == False` and contribute nothing — preserving failure isolation."""
    adapters: list[ProviderAdapter] = [
        LatitudeAdapter(client, settings),
        HetznerAdapter(client, settings),
        HuggingFaceAdapter(client, settings),
        PhalaAdapter(client, settings),
    ]
    if settings.demo_enabled:
        adapters.append(DemoAdapter(client, settings))
    return adapters


__all__ = ["ProviderAdapter", "build_adapters"]
