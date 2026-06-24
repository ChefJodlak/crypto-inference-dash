# Platform API reference

The unified REST API. One surface over four providers and two planes. Base URL:

```
https://api.<your-domain>/v1
```

It deliberately borrows conventions you already know: **Stripe-style** resources/errors/
idempotency for the control plane, **OpenAI-compatible** shapes for the inference plane.

## Conventions

| Topic | Rule |
|---|---|
| **Auth** | `Authorization: Bearer sk_live_…` (platform API key) or a dashboard session cookie. Keys are project-scoped and carry scopes. |
| **Content type** | `application/json` (except inference streaming → `text/event-stream`). |
| **Versioning** | Path-based `/v1`. Breaking changes ship under `/v2`. |
| **IDs** | Type-prefixed: `off_`, `inst_`, `op_`, `key_`, `proj_`. |
| **Pagination** | Cursor: `?limit=` (default 25, max 100) + `?cursor=`. Response: `{ "data": [...], "has_more": bool, "next_cursor": "..." }`. |
| **Filtering** | Flat query params: `?plane=compute&kind=gpu_vm&gpu_model=H100&region=reg_us_east`. |
| **Idempotency** | `Idempotency-Key: <uuid>` on every `POST`. Same key replays the stored response for 24h. |
| **Async** | Mutations return **202** with an `operation` to poll. Reads are synchronous. |
| **Rate limits** | Per-key token bucket. Headers `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`. `429` on breach. |
| **Money** | Always `{ "amount_micros": int, "currency": "USD" }`. |

### Error envelope

```json
{
  "error": {
    "type": "invalid_request_error",
    "code": "offering_out_of_stock",
    "message": "Offering off_lat_g3a100_sao is not currently available in reg_sao.",
    "param": "offering_id",
    "request_id": "req_8sJ2k…"
  }
}
```

`type` ∈ `invalid_request_error | authentication_error | permission_error |
not_found | rate_limit_error | provider_error | conflict | api_error`.
HTTP status mirrors `type` (`400/401/403/404/429/502/409/500`).

---

## Catalog & listings

Read-only, served from the local synced catalog (never blocks on a provider).

### List providers
```http
GET /v1/providers
```
```json
{ "data": [
  { "id": "latitude",    "name": "Latitude.sh",  "planes": ["compute"], "status": "healthy" },
  { "id": "hetzner",     "name": "Hetzner Cloud", "planes": ["compute"], "status": "healthy" },
  { "id": "huggingface", "name": "Hugging Face",  "planes": ["inference"], "status": "healthy" },
  { "id": "phala",       "name": "Phala",         "planes": ["compute","inference"], "status": "healthy" }
] }
```

### List regions
```http
GET /v1/regions
```
Returns canonical regions with the provider codes that map to them.

### List offerings (the marketplace query)
```http
GET /v1/offerings
  ?plane=compute            # compute | inference
  &kind=gpu_vm              # repeatable
  &provider=latitude        # repeatable
  &region=reg_us_east
  &gpu_model=H100           # specs filter
  &min_vram_gb=80
  &min_vcpu=8 &min_memory_gb=32
  &arch=x86
  &confidential=true        # TEE only
  &availability=in_stock
  &max_price_hour_micros=4000000
  &sort=price_hour.asc      # price_hour | price_month | throughput | latency
  &limit=25 &cursor=...
```
```json
{
  "data": [
    {
      "id": "off_lat_g3a100_sao",
      "provider": "latitude",
      "plane": "compute",
      "kind": "gpu_bare_metal",
      "name": "g3.a100.medium",
      "region": { "id": "reg_sao", "name": "São Paulo", "country": "BR" },
      "specs": {
        "vcpu": 32, "memory_gb": 256, "arch": "x86",
        "disks": [{ "size_gb": 1920, "type": "nvme", "count": 2 }],
        "gpu": { "model": "A100", "count": 1, "vram_gb": 80 }
      },
      "capabilities": { "confidential": false, "supports_user_data": true },
      "availability": "low",
      "images": ["img_ubuntu_22_04", "img_debian_12"],
      "prices": [
        { "unit": "hour",  "term": "on_demand", "amount": { "amount_micros": 1500000, "currency": "USD" } },
        { "unit": "month", "term": "monthly",   "amount": { "amount_micros": 750000000, "currency": "USD" } }
      ]
    }
  ],
  "has_more": true,
  "next_cursor": "eyJpZCI6..."
}
```

### Get an offering
```http
GET /v1/offerings/{offering_id}
```
Includes `images` (full objects), per-region availability, and all price terms.

### List images
```http
GET /v1/images?offering=off_lat_g3a100_sao
```

### List inference models
```http
GET /v1/models?modality=text&supports_tools=true&sort=price_input.asc
```
```json
{ "data": [
  {
    "id": "model_llama_3_3_70b",
    "name": "llama-3.3-70b-instruct",
    "modalities": ["text"],
    "context_length": 131072,
    "capabilities": { "supports_tools": true, "supports_structured_output": true },
    "routes": [
      { "provider": "huggingface", "status": "live",
        "price_input":  { "amount_micros": 150, "currency": "USD" },   // per token... see note
        "price_output": { "amount_micros": 600, "currency": "USD" },
        "throughput_tps": 240, "latency_ms": 180, "confidential": false },
      { "provider": "phala", "status": "live",
        "price_input":  { "amount_micros": 200, "currency": "USD" },
        "price_output": { "amount_micros": 700, "currency": "USD" },
        "confidential": true }
    ]
  }
] }
```
> Token prices are stored per **million** tokens upstream (HF) but normalized to per-token
> `Money`; the SDK exposes a `per_million` helper for display.

---

## Instances (servers / GPUs)

### Provision an instance
```http
POST /v1/instances
Idempotency-Key: 6f1c…
```
```json
{
  "project_id": "proj_abc",
  "offering_id": "off_htz_cpx41_fsn1",
  "name": "api-worker-01",
  "image_id": "img_ubuntu_24_04",
  "region_id": "reg_eu_central",        // optional if offering is region-bound
  "ssh_key_ids": ["sshkey_1"],
  "billing_term": "hour",                // hour | month | reserved
  "user_data": "#cloud-config\n…",       // optional cloud-init
  "options": {                            // provider-validated extras
    "raid": "raid-1",
    "enable_ipv4": true,
    "compose": "…"                        // Phala: docker-compose for CVM deploy
  },
  "labels": { "env": "prod" }
}
```
**202 Accepted**
```json
{
  "instance": { "id": "inst_9x", "status": "pending", "name": "api-worker-01",
                "provider": "hetzner", "offering_id": "off_htz_cpx41_fsn1" },
  "operation": { "id": "op_77", "type": "provision", "status": "queued", "progress": 0 }
}
```
The instance is created asynchronously — poll the operation (below) or subscribe to the
`instance.running` webhook. Phala GPU provisioning may take hours; the operation stays
`running` with a long deadline.

### List / get instances
```http
GET /v1/instances?project_id=proj_abc&status=running&provider=hetzner
GET /v1/instances/{instance_id}
```
```json
{
  "id": "inst_9x", "name": "api-worker-01", "status": "running",
  "provider": "hetzner", "kind": "vm",
  "offering_id": "off_htz_cpx41_fsn1",
  "region": { "id": "reg_eu_central", "name": "Falkenstein" },
  "ipv4": "203.0.113.10", "ipv6": "2a01:…",
  "specs": { "vcpu": 8, "memory_gb": 16, "arch": "x86", "disks": [...] },
  "price": { "unit": "hour", "amount": { "amount_micros": 1900, "currency": "EUR" } },
  "confidential": false,
  "created_at": "2026-06-24T12:00:00Z"
}
```
For confidential instances (Phala), the body also carries `attestation`
(`{ proof_of_cloud, mrtd, rtmr0..3, verified_at }`).

### Instance actions
```http
POST /v1/instances/{instance_id}/actions
```
```json
{ "action": "reboot" }   // power_on | power_off | reboot | reinstall | resize | rescue
```
Reinstall/resize carry params (`{ "action": "reinstall", "image_id": "img_debian_12" }`,
`{ "action": "resize", "offering_id": "off_htz_cpx51_fsn1" }`). Returns **202** + operation.

### Update / delete
```http
PATCH  /v1/instances/{instance_id}     # { "name": "...", "labels": {...} }
DELETE /v1/instances/{instance_id}     # → 202 + delete operation
```

### Metrics & access
```http
GET /v1/instances/{instance_id}/metrics?metric=cpu,net&window=1h&step=60s
GET /v1/instances/{instance_id}/credentials   # root pw / console URL (sensitive, audited)
```

---

## Operations (uniform async tracking)

```http
GET /v1/operations/{operation_id}
GET /v1/operations?instance_id=inst_9x&status=running
```
```json
{
  "id": "op_77", "type": "provision", "status": "running", "progress": 60,
  "instance_id": "inst_9x",
  "error": null,
  "created_at": "...", "started_at": "...", "finished_at": null
}
```
Terminal `status` ∈ `succeeded | failed | cancelled`. On `failed`, `error` is
`{ "code": "...", "message": "..." }`. `progress` is real for Hetzner, synthesized for
Latitude/Phala.

**Live updates** (dashboard): `GET /v1/operations/{id}/events` is an SSE stream emitting the
operation each time it changes — avoids client polling.

---

## SSH keys
```http
GET    /v1/ssh-keys?project_id=proj_abc
POST   /v1/ssh-keys      # { project_id, name, public_key }  → returns fingerprint
DELETE /v1/ssh-keys/{id}
```

---

## Inference (the request plane)

OpenAI-compatible so existing clients work by swapping `base_url` + key.

### Chat completions
```http
POST /v1/inference/chat/completions
```
```json
{
  "model": "llama-3.3-70b-instruct",     // canonical model id or name
  "route": "cheapest",                    // optional: cheapest | fastest | <provider>
  "messages": [{ "role": "user", "content": "Hello" }],
  "max_tokens": 512,
  "temperature": 0.7,
  "stream": true,
  "tools": [...],
  "response_format": { "type": "json_object" }
}
```
- `stream: false` → a single OpenAI-shaped completion with `usage`.
- `stream: true` → `text/event-stream` of `chat.completion.chunk`s, terminated by `data: [DONE]`.
- The chosen route is returned in the `x-route-provider` response header (and `system_fingerprint`).
- For confidential routes (Phala), the response includes `attestation` and the header
  `x-attestation-id` for verification.

### Embeddings & images
```http
POST /v1/inference/embeddings        # { model, input: string | string[] }
POST /v1/inference/images/generations # { model, prompt, size, n }
```

### Deployed (dedicated) inference — optional advanced
Deploy a model onto a rented GPU/CVM and get a private endpoint:
```http
POST /v1/inference/deployments
{ "model_id": "model_llama_3_3_70b", "offering_id": "off_phala_h200", "replicas": 1, "confidential": true }
→ 202 + operation (type: deploy_inference)

GET /v1/inference/deployments
```
A deployment is backed by an `Instance` running vLLM plus an `inference_route` pointing at it;
once `running` it is callable through the same `/v1/inference/chat/completions` by its model id.

---

## Billing & usage
```http
GET /v1/usage?project_id=proj_abc&from=2026-06-01&to=2026-06-30&group_by=plane,provider
GET /v1/billing/balance        # { balance: Money }
GET /v1/invoices
```
`usage` returns metered lines aggregated by the requested dimensions, each with `quantity`,
`unit`, `unit_price`, and `amount`.

---

## Account & integrations
```http
GET/POST           /v1/projects
GET/POST/DELETE     /v1/api-keys           # create returns the plaintext secret ONCE
GET/POST/DELETE     /v1/webhooks
GET/POST/DELETE     /v1/provider-credentials   # BYO provider keys (billing_mode: byo)
```

## Webhooks (platform → your server)

Registered per org; signed with `X-Platform-Signature` (HMAC-SHA256 of the body).

| Event | Fires when |
|---|---|
| `operation.succeeded` / `operation.failed` | Any async op reaches terminal state |
| `instance.provisioning` / `instance.running` / `instance.error` | Instance status transitions |
| `instance.deleted` | Instance torn down |
| `deployment.ready` | Dedicated inference endpoint is callable |
| `usage.threshold_reached` | Spend crosses a configured limit |

```json
{
  "id": "evt_…", "type": "instance.running", "created_at": "...",
  "data": { "instance": { "id": "inst_9x", "ipv4": "203.0.113.10", "status": "running" } }
}
```

---

## Endpoint summary

| Method | Path | Plane | Async |
|---|---|---|---|
| GET | `/v1/providers` | both | – |
| GET | `/v1/regions` | both | – |
| GET | `/v1/offerings` `[/{id}]` | both | – |
| GET | `/v1/images` | compute | – |
| GET | `/v1/models` `[/{id}]` | inference | – |
| POST | `/v1/instances` | compute | ✓ |
| GET | `/v1/instances` `[/{id}]` | compute | – |
| POST | `/v1/instances/{id}/actions` | compute | ✓ |
| PATCH/DELETE | `/v1/instances/{id}` | compute | ✓ (delete) |
| GET | `/v1/instances/{id}/metrics` `/credentials` | compute | – |
| GET | `/v1/operations` `[/{id}]` `[/{id}/events]` | both | – |
| GET/POST/DELETE | `/v1/ssh-keys` | compute | – |
| POST | `/v1/inference/chat/completions` | inference | stream |
| POST | `/v1/inference/embeddings` `/images/generations` | inference | – |
| POST/GET | `/v1/inference/deployments` | both | ✓ |
| GET | `/v1/usage` `/billing/balance` `/invoices` | both | – |
| * | `/v1/projects` `/api-keys` `/webhooks` `/provider-credentials` | – | – |

Provider-specific mapping for each of these lives in
[provider-adapters.md](./provider-adapters.md).
