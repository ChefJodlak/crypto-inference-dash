# Obscura Marketplace API

A FastAPI service that fetches infrastructure catalogs **live** from four providers,
normalizes them into one shape, and serves the dashboard marketplace.

```
Latitude.sh ─┐
Hetzner ─────┤ compute  ──▶ GET /v1/offerings  ──▶ apps/web marketplace
Phala ───────┘
HuggingFace ─┐ inference ──▶ GET /v1/models     ──▶ apps/web inference
Phala ───────┘
```

One adapter per provider (`app/providers/`) keeps every provider quirk isolated;
the aggregator (`app/services.py`) fans out concurrently, caches each catalog
(no provider has catalog webhooks), and tolerates any single provider failing.

## Quickstart

```bash
cd apps/api
python3.11 -m venv .venv          # 3.11+ required (uses X | None unions, PEP 604)
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env              # optional — fill in provider keys
uvicorn app.main:app --reload --port 8787
```

Then:

- Interactive docs: http://localhost:8787/docs
- Marketplace catalog: http://localhost:8787/v1/offerings
- Inference models (works with **no key — HF listing is public**): http://localhost:8787/v1/models

**No keys?** With no compute provider configured the API serves a built-in
**sample catalog** so the dashboard renders end-to-end. Add real keys and the
sample drops out automatically. Set `OBSCURA_DEMO=false` to disable it entirely.

## Wiring the dashboard

The marketplace (`apps/web/src/app/dashboard/marketplace/page.tsx`) fetches this
API on mount via `apps/web/src/lib/api.ts`, falling back to the local mock
catalog if the API is unreachable. Point it at a non-default URL with:

```bash
# apps/web/.env.local
NEXT_PUBLIC_OBSCURA_API=http://localhost:8787
```

`/v1/offerings` returns a **superset of the dashboard's `Offering` type** (same
camelCase field names: `priceHr`, `region`, `gpu`, `availability`, …) plus
`provider`, `regionLabel`, `priceMonth`, so rows map straight through.

## Endpoints

| Method | Path | Plane | Notes |
|---|---|---|---|
| GET | `/v1/offerings` | compute | Filters: `kind`, `region`, `provider`, `confidential`, `arch`, `availability`, `min_vram`, `max_price`, `q`, `sort`, `limit` |
| GET | `/v1/offerings/{id}` | compute | Single offering |
| GET | `/v1/models` | inference | Filters: `modality`, `supports_tools`, `q`, `sort`, `limit` |
| GET | `/v1/providers` | both | Per-provider health + offering counts |
| GET | `/v1/regions` | both | Canonical regions present in the catalog |
| GET | `/healthz` | — | Liveness + config summary |

`/v1/offerings` response:

```jsonc
{
  "data": [
    { "id": "htz_cpx41_fsn", "provider": "hetzner", "name": "CPX41", "kind": "vm",
      "gpu": null, "vcpu": 8, "ram": 16, "disk": "240GB NVMe",
      "region": "fsn", "regionLabel": "Falkenstein", "country": "DE",
      "arch": "x86", "confidential": false, "priceHr": 0.027, "currency": "USD",
      "availability": "in_stock", "images": ["ubuntu-24.04", "debian-12"] }
  ],
  "count": 1,
  "stale": false,                       // true when a cached value is served after a provider error
  "providers": [ { "id": "hetzner", "status": "healthy", "offerings": 42 } ]
}
```

## How each provider maps

| Provider | Plane | Catalog source | Auth | Notes |
|---|---|---|---|---|
| **Latitude.sh** | compute | `GET /plans` (+ `/plans/virtual_machines`) | `Bearer` + `API-Version` | bare metal / GPU / VM; `sev` feature ⇒ confidential; one offering per (plan × region) |
| **Hetzner Cloud** | compute | `GET /server_types` + `/datacenters` | `Bearer` (project) | VMs only; EUR→USD via `OBSCURA_EUR_USD`; availability from datacenters |
| **HuggingFace** | inference | `GET /v1/models` (router) | none (token optional) | each `(model, provider)` ⇒ a route; pricing per **Mtok** |
| **Phala** | compute + inference | `cvms/list-nodes` | `X-API-Key` | confidential GPU/CVM (TEE); REST is beta, parsed defensively |

Details and lifecycle/normalization rules live in
[`../../docs/provider-adapters.md`](../../docs/provider-adapters.md).

## Configuration

All optional; see `.env.example`. Provider creds: `HETZNER_TOKEN`,
`LATITUDE_API_TOKEN`, `HUGGINGFACE_TOKEN`/`HF_BILL_TO`, `PHALA_API_KEY`.
Service tuning (`OBSCURA_`-prefixed): `CACHE_TTL` (default 300s),
`REQUEST_TIMEOUT`, `CORS_ORIGINS`, `EUR_USD`, `DEMO`.

## Layout

```
app/
  main.py            FastAPI app, CORS, lifespan (shared httpx client)
  config.py          env-driven settings
  schemas.py         Pydantic response models (mirror the frontend Offering)
  cache.py           async TTL cache (single-flight + stale-on-error)
  normalize.py       region / GPU / disk normalization tables
  services.py        concurrent aggregation + filter/sort
  providers/         one adapter per provider (+ demo sample catalog)
  routers/           offerings, models, meta
```

## Notes & limits

- In-process cache → fine for one worker; use Redis behind multiple workers.
- This is the **read/catalog** plane. Provisioning (`POST /v1/instances`),
  inference proxying, auth, and billing from [`../../docs/api.md`](../../docs/api.md)
  are not implemented here yet.
- Hetzner prices are converted EUR→USD with a static rate; swap for a live FX
  feed before charging real money.
