"""Hand-maintained mapping tables.

No provider agrees on region codes, GPU model strings, or image slugs, so each
adapter routes its raw values through these helpers to produce canonical values.
Keep provider-specific quirks in the adapters; keep the shared vocabulary here.
"""

from __future__ import annotations

import re

# canonical region code -> (label, ISO country). Superset of the dashboard's
# REGIONS map in fleet.ts; the frontend should prefer `regionLabel` for display.
REGIONS: dict[str, tuple[str, str]] = {
    "fra": ("Frankfurt", "DE"),
    "nbg": ("Nuremberg", "DE"),
    "fsn": ("Falkenstein", "DE"),
    "hel": ("Helsinki", "FI"),
    "lon": ("London", "GB"),
    "ash": ("Ashburn", "US"),
    "hil": ("Hillsboro", "US"),
    "nyc": ("New York", "US"),
    "chi": ("Chicago", "US"),
    "dal": ("Dallas", "US"),
    "lax": ("Los Angeles", "US"),
    "mia": ("Miami", "US"),
    "sea": ("Seattle", "US"),
    "sjc": ("San Jose", "US"),
    "tor": ("Toronto", "CA"),
    "sao": ("São Paulo", "BR"),
    "mex": ("Mexico City", "MX"),
    "sgp": ("Singapore", "SG"),
    "tyo": ("Tokyo", "JP"),
    "syd": ("Sydney", "AU"),
}

# provider location/site code -> canonical region code
_PROVIDER_REGION: dict[str, str] = {
    # Hetzner locations
    "fsn1": "fsn",
    "nbg1": "nbg",
    "hel1": "hel",
    "ash": "ash",
    "hil": "hil",
    "sin": "sgp",
    # Latitude sites (uppercase in their API)
    "fra": "fra",
    "fra2": "fra",
    "sao": "sao",
    "sao2": "sao",
    "nyc": "nyc",
    "chi": "chi",
    "dal": "dal",
    "lax": "lax",
    "mia": "mia",
    "sea": "sea",
    "san": "sjc",
    "tor": "tor",
    "mex": "mex",
    "lon": "lon",
    "tyo": "tyo",
    "syd": "syd",
    "sgp": "sgp",
    "bgt": "sao",
}


def region(provider_code: str | None) -> tuple[str, str, str]:
    """(canonical_code, label, country) for a provider location/site code."""
    if not provider_code:
        return ("unknown", "Unknown", "")
    raw = provider_code.strip().lower()
    code = _PROVIDER_REGION.get(raw, raw[:3] if len(raw) >= 3 else raw)
    label, country = REGIONS.get(code, (provider_code.upper(), ""))
    return (code, label, country)


# --- GPU model normalization ---

# Default VRAM (GB per card) by canonical model, used when a provider omits it.
_GPU_VRAM: dict[str, int] = {
    "B300": 288,
    "B200": 192,
    "H200": 141,
    "H100": 80,
    "A100": 80,
    "L40S": 48,
    "L40": 48,
    "A6000": 48,
    "A40": 48,
    "L4": 24,
    "RTX 4090": 24,
    "RTX 5090": 32,
    "A10": 24,
    "V100": 32,
    "T4": 16,
}

# ordered so longer / more specific tokens win
_GPU_PATTERNS: list[tuple[str, str]] = [
    (r"b300", "B300"),
    (r"b200", "B200"),
    (r"h200", "H200"),
    (r"h100", "H100"),
    (r"a100", "A100"),
    (r"l40s", "L40S"),
    (r"l40", "L40"),
    (r"a6000", "A6000"),
    (r"a40", "A40"),
    (r"rtx\s*5090", "RTX 5090"),
    (r"rtx\s*4090", "RTX 4090"),
    (r"a10\b", "A10"),
    (r"l4\b", "L4"),
    (r"v100", "V100"),
    (r"t4\b", "T4"),
]


def gpu_model(raw: str | None) -> str:
    if not raw:
        return "GPU"
    s = raw.lower()
    for pattern, canonical in _GPU_PATTERNS:
        if re.search(pattern, s):
            return canonical
    return raw.replace("NVIDIA", "").replace("nvidia", "").strip() or "GPU"


def gpu_vram(model: str, provided: int | float | None = None) -> int:
    if provided:
        return int(provided)
    return _GPU_VRAM.get(model, 0)


# --- misc helpers ---


def to_int_gb(value: float | int | str | None) -> int:
    """Best-effort GB integer from messy provider memory fields."""
    if value is None:
        return 0
    if isinstance(value, (int, float)):
        return int(round(value))
    m = re.search(r"[\d.]+", str(value))
    return int(round(float(m.group()))) if m else 0


def availability_from_stock(level: str | None) -> str:
    """Map provider stock vocabularies onto in_stock / low / out_of_stock."""
    if not level:
        return "out_of_stock"
    s = level.strip().lower()
    if s in {"high", "medium", "available", "in_stock"}:
        return "in_stock"
    if s in {"low", "limited"}:
        return "low"
    return "out_of_stock"


def format_disk_gb(size_gb: float | int, *, kind: str = "SSD", count: int = 1) -> str:
    def human(gb: float) -> str:
        if gb >= 1000:
            tb = gb / 1000
            return f"{tb:.2f}".rstrip("0").rstrip(".") + "TB"
        return f"{int(round(gb))}GB"

    label = human(size_gb)
    return f"{count}× {label} {kind}" if count > 1 else f"{label} {kind}"
