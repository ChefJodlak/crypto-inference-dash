# Provider adapters

How each provider maps onto the canonical model. This is the integration spec: implement one
adapter per provider against the `ProviderAdapter` interface from
[architecture.md](./architecture.md#2-the-adapter-pattern), and keep every provider quirk
inside it.

## Capability matrix

| | Latitude.sh | Hetzner Cloud | HuggingFace | Phala |
|---|---|---|---|---|
| **Planes** | compute | compute | inference | compute + inference |
| **Compute kinds** | bare_metal, vm, gpu_bare_metal, gpu_vm | vm | – | confidential_cvm (+ gpu) |
| **GPU** | ✓ (A100/H100/L40S) | ✗ | – (serverless) | ✓ (H100/H200/B200, TEE) |
| **Arch** | x86 | x86 + arm | – | x86 |
| **Confidential/TEE** | partial (`sev` feature) | ✗ | ✗ | ✓ (TDX + NVIDIA CC) |
| **Inference** | – | – | ✓ chat/embed/image/asr | ✓ confidential chat |
| **Base URL** | `api.latitude.sh` | `api.hetzner.cloud/v1` | `router.huggingface.co/v1` | `cloud-api.phala.network/api/v1` |
| **Auth** | `Bearer` + `API-Version` | `Bearer` (project-scoped) | `Bearer` + `X-HF-Bill-To` | `X-API-Key` |
| **Async signal** | poll `status` | `Action` w/ `progress` | n/a (sync) | poll cvm `status` |
| **Webhooks** | ✗ | ✗ | n/a | ✗ |
| **Catalog price** | `pricing.{USD,BRL}.{hour,month,year}` | `prices[]` `{net,gross}` per location | `/v1/models` per Mtok | per-GPU-hour |
| **Rate limit** | 60 GET / 20 write per min | 3600/hr | $-based | beta |

> **Universal consequence:** no provider has catalog or provisioning webhooks → the platform
> always **syncs catalogs** and **polls operations**. Build for that, not events.

---

## Latitude.sh

- **Catalog →** `GET /plans` (bare metal) + `GET /plans/virtual_machines` (VMs). Merge both;
  set `kind` from presence of `specs.gpu` and the bare-metal/VM source. `GET /plans/operating_systems`
  → images (each carries `provisionable_on[]` plan slugs → fill `offering.images`).
  `GET /regions` → regions. Availability is in `plan.regions[].{stock_level, locations.in_stock}`.
- **Order →** `POST /servers` with `{ project, plan, site, operating_system, hostname, ssh_keys[], billing }`.
  GPU VMs use `POST /virtual_machines` — **two create flows**; the adapter picks by `kind`.
- **Quirks the adapter absorbs:**
  - `API-Version: 2023-06-01` header on every call; JSON:API envelope (`data.type/attributes`).
  - **Site codes** (`SAO`, `FRA`, `NYC`) are the orderable key, *distinct* from region slugs —
    `provider_regions.provider_code` stores the site code.
  - Catalog prices are **decimals**; instance/usage prices are **cents** → normalize both to `Money` micros.
  - Two currencies (USD/BRL) → emit two `Price` entries or pick USD.
- **Lifecycle map:** `deploying→provisioning`, `on→running`, `off→stopped`,
  `failed_deployment→error`, `rescue_mode|disk_erasing→provisioning(detail)`.
  No progress field → synthesize (0 queued, 50 deploying, 100 on). Poll `GET /servers/{id}`.
- **Delete:** `DELETE /servers/{id}` (immediate) or `POST /servers/{id}/schedule_deletion`
  (end of cycle) — expose the latter as a `delete` option `{ "when": "cycle_end" }`.

## Hetzner Cloud

- **Catalog →** `GET /server_types` (carries `prices[]` per location **and**
  `locations[].available` — one call gives spec + price + availability). `GET /images`,
  `GET /locations`, `GET /datacenters`. `GET /pricing` for the full price book.
- **Order →** `POST /servers` `{ name, server_type, image, location, ssh_keys[], user_data,
  start_after_create, public_net }`. Returns `{ server, action, next_actions[], root_password }`.
- **Quirks the adapter absorbs:**
  - The gold-standard async model: every mutation returns an **`Action`**
    `{ id, status: running|success|error, progress: 0–100 }`. `pollOperation` reads
    `GET /actions/{id}`; map `progress` straight through (the only provider where it's real).
  - A create can spawn `next_actions[]` (e.g. power-on) — track them all under one Operation.
  - Money is `{ net, gross }` **decimal strings** in **EUR** → parse as decimal into micros,
    set `tax_model`. Included traffic is in **bytes**.
  - `architecture` (`x86|arm`) and `cpu_type` (`shared|dedicated`) → fold into `specs.arch`
    and a capability tag. **No GPU** — never surfaces in GPU filters.
  - Names (`cx22`, `fsn1`, `ubuntu-24.04`) are stable ids — prefer them over numeric ids.
- **Lifecycle map:** action `running→provisioning/…`, server `running→running`,
  `off→stopped`, `initializing|starting→provisioning`, action `error→error`.
- **Errors to handle:** `409 conflict` (retry), `423 locked` (action in flight),
  `412 resource_unavailable` (sold out in location → mark offering `out_of_stock`).
- **Note:** Hetzner **bare metal** is a separate "Robot" API (different host/auth) — out of
  scope for v1; if added later it's a *second* adapter, not an extension of this one.

## HuggingFace Inference Providers

- **Catalog →** `GET https://router.huggingface.co/v1/models` is the goldmine: per model a
  `providers[]` array with `pricing.{input,output}` (USD/Mtok), `context_length`,
  `supports_tools`, `supports_structured_output`, `first_token_latency_ms`, `throughput`.
  Map each `(model, provider)` to an `inference_route`. Also
  `GET https://huggingface.co/api/models?inference_provider=…&pipeline_tag=…` for discovery
  by task. Refresh frequently (prices/latency are live).
- **Invoke →** `POST https://router.huggingface.co/v1/chat/completions` — OpenAI-shaped,
  drop-in. Other tasks via the HF `InferenceClient` shapes (`feature-extraction`,
  `text-to-image`, `automatic-speech-recognition`).
- **Quirks the adapter absorbs:**
  - Provider routing via the **`model` suffix**: `:fastest` / `:cheapest` / `:<provider>`.
    Map our `route` policy onto this (or pick a route from our synced catalog and pin it).
  - `Bearer <HF token>`; `X-HF-Bill-To: <org>` to attribute cost when reselling.
  - **Pass-through pricing, no markup** upstream — our margin is added in metering, not here.
  - Quota is **$-based**, not RPS — track spend, not request counts.
  - BYO mode: a customer's HF (or provider) key stored in `provider_credentials` → billed by
    the provider directly; the adapter swaps the bearer token.
- **No compute lifecycle** — `createInstance` etc. are undefined; `planes = ['inference']`.
  (HF **Inference Endpoints**, the dedicated-deployment product, is a separate integration if
  we want managed dedicated endpoints — model it as a `deploy_inference` operation later.)

## Phala (GPU TEE)

- **Catalog →** discovery is via **nodes / instance-types**, not a clean SKU list:
  `phala deploy nodes` / `GET /api/v1/cvms/list-nodes` (GPU availability + region surface here),
  `phala deploy instance-types` (CPU types `tdx.small/medium/large`). The adapter assembles
  synthetic offerings: `(gpu_model × count 1–8 × region × term)` for GPU; instance-types for CPU.
  Confidential inference models come from the Phala AI catalog (OpenAI/OpenRouter-compatible).
- **Order →** **not a simple create.** Deploy a **docker-compose** into a CVM:
  `POST /api/v1/cvms/provision` → returns `compose_hash` → encrypt env vars client-side against
  the CVM's `encrypted_env_pubkey` → finalize. The adapter wraps this multi-step flow (or the
  `phala deploy` CLI) behind `createInstance`. For "host an LLM," it injects a **vLLM** compose
  with the chosen HF model id + token (as an encrypted secret).
- **Quirks the adapter absorbs:**
  - `X-API-Key` auth; REST is **beta** (`cloud-api.phala.network`), CLI (`@phala/phala-cli`)
    is the canonical client — the adapter may shell out to it or call REST per environment.
  - **GPU provisioning ~1 day** → `createInstance` returns an Operation with an hours/days
    deadline; status flow `Preparing→Starting→Running`.
  - **Docker images must be pinned by SHA256 digest** or attestation breaks — validate in the adapter.
  - **Storage bills even while stopped**; on-demand GPU has a **24h minimum** → set
    `price.min_commitment_hours = 24`.
  - Payment rail (fiat vs crypto credits) is unconfirmed — treat as account credit balance.
- **TEE / attestation (the differentiator):** a running CVM exposes `GET /attestation`
  (TDX quote + measurements); verify via `POST /api/v1/attestations/verify` →
  `{ proof_of_cloud, checksum, quote:{ mrtd, rtmr0..3, ... } }`. The adapter populates
  `instance.attestation` and sets `capabilities.confidential=true`. For confidential inference,
  responses carry an attestation id surfaced by the gateway.
- **Lifecycle map:** `Preparing|Starting→provisioning`, `Running→running`, `Stopped→stopped`,
  error codes `ERR-{MODULE}-{CODE}→error`.

---

## Normalization checklists (apply in every adapter)

**Regions.** Maintain `provider_regions(provider, provider_code → region_id)`. Seed from
`list_regions`, hand-curate the canonical grouping (e.g. Hetzner `fsn1`+`nbg1` and Latitude
`FRA` all → `reg_eu_central` or kept distinct by city — your call, but make it explicit).

**Images.** Maintain `provider_images(provider, provider_slug → image_id)`. Collapse
`ubuntu-24.04` / `ubuntu_22_04_x64_lts` / etc. to canonical `img_ubuntu_*`. Respect
per-offering provisionability (Latitude `provisionable_on`, Hetzner arch match).

**GPU model names.** Normalize `A100`/`H100`/`H200`/`B200`/`L40S` to a canonical enum so
cross-provider GPU filters work. Carry `vram_gb` and `count`.

**Pricing.** Convert at the adapter edge to `Money` micros + currency + `BillingUnit`:
- Latitude: catalog decimals & instance cents → micros; USD (drop or keep BRL).
- Hetzner: `{net,gross}` decimal strings → micros, EUR, set `tax_model`.
- HF: per-Mtok → per-token micros (`token_input`/`token_output`).
- Phala: per-GPU-hour → micros, `min_commitment_hours=24`; storage as a separate `gb_hour` line.

**Lifecycle.** Every adapter implements `mapInstanceStatus(raw) → InstanceStatus` and, where a
provider lacks `progress`, synthesizes it. `pollOperation` reads the provider's native handle
stored in `operation.provider_ref`.

**Failure isolation.** A provider outage marks its offerings stale (availability `unknown`)
and fails only its operations; the inference gateway can fail a chat request over to another
route for the same model.
