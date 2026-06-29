# Architecture

How the platform is structured, and why. The driving constraint is the
[two-plane split](./README.md#the-core-idea-two-planes): provisioned **compute** is async,
stateful, and webhook-less; **inference** is stateless and request-scoped. They share a
catalog and a billing ledger but almost nothing else.

## 1. Services

```mermaid
flowchart TB
  subgraph Edge
    WEB[web — Next.js dashboard]
    SDK[API clients / SDK]
  end
  subgraph Platform
    API[api — Platform REST /v1]
    INF[inference-gateway]
    subgraph Workers[worker processes]
      SYNC[catalog-sync]
      ORCH[orchestrator + pollers]
      METER[metering]
    end
    ADP[[adapters package]]
  end
  subgraph Data
    PG[(Postgres)]
    RD[(Redis)]
    OBJ[(Object store — logs)]
  end
  WEB --> API
  SDK --> API
  WEB -->|chat stream| INF
  API --> PG
  API --> RD
  INF --> RD
  SYNC --> ADP --> PG
  ORCH --> ADP
  ORCH --> PG
  INF --> ADP
  METER --> PG
  RD -. jobs .-> SYNC
  RD -. jobs .-> ORCH
  ORCH --> OBJ
```

| Service | Responsibility | Scaling |
|---|---|---|
| **api** | Public `/v1` REST, auth, validation, writes intents to DB + enqueues jobs. Never calls providers synchronously for mutations. | Stateless, horizontal |
| **inference-gateway** | OpenAI-compatible proxy. Routes a chat/embedding/image request to the right provider adapter, streams the response back, emits a usage record. | Stateless, horizontal; the one service that is latency-critical |
| **catalog-sync** | Scheduled per-provider jobs that pull offerings/regions/images/models into the local catalog. | Cron-triggered jobs |
| **orchestrator** | Drives the provisioning state machine; spawns pollers that watch provider lifecycle until terminal. | Job concurrency per provider |
| **metering** | Consumes usage events, rolls them into `usage_records`, applies pricing, feeds billing. | Queue consumer |
| **adapters** | Library (not a service) implementing `ProviderAdapter` per provider. Imported by api, inference-gateway, and workers. | n/a |

### Why mutations are async everywhere

None of the four providers offer provisioning webhooks. Hetzner gives a pollable `Action`
with `progress`; Latitude and Phala require polling instance `status`; Phala GPU
provisioning can take **~1 day**. So a request-scoped `POST` cannot wait for "running."

Every state-changing call therefore:

1. `api` validates, persists an `Instance` row (`status=pending`) + an `Operation` row
   (`status=queued`), returns **202** with both IDs.
2. `orchestrator` picks up the job, calls the adapter to start the action, then polls.
3. The client watches `GET /v1/operations/{id}` (or subscribes via SSE) until terminal.
4. On terminal success, the platform emits a webhook (`instance.running`, etc.) to the customer.

This gives one uniform progress contract over three different provider async models.

## 2. The adapter pattern

The adapter layer is the heart of normalization. One module per provider implements a
shared interface; everything above it speaks only canonical types.

```ts
// packages/adapters/src/types.ts
export interface ProviderAdapter {
  readonly id: ProviderId; // 'latitude' | 'hetzner' | 'huggingface' | 'phala'
  readonly planes: Plane[]; // which planes this provider serves

  // ---- catalog (compute + inference) ----
  listOfferings(creds: ProviderCreds): Promise<RawOffering[]>;
  listRegions(creds: ProviderCreds): Promise<RawRegion[]>;
  listImages?(creds: ProviderCreds): Promise<RawImage[]>;   // compute only
  listModels?(creds: ProviderCreds): Promise<RawModel[]>;   // inference only

  // ---- compute lifecycle ----
  createInstance?(req: CreateInstanceReq): Promise<ProvisionHandle>;
  getInstance?(ref: ProviderRef): Promise<RawInstance>;
  performAction?(ref: ProviderRef, action: InstanceAction): Promise<OperationHandle>;
  deleteInstance?(ref: ProviderRef): Promise<OperationHandle>;
  pollOperation?(handle: OperationHandle): Promise<OperationState>;
  getMetrics?(ref: ProviderRef, window: TimeWindow): Promise<MetricSeries[]>;

  // ---- inference ----
  chatCompletion?(req: ChatReq, creds: ProviderCreds): Promise<ChatResult | AsyncIterable<ChatChunk>>;
  embeddings?(req: EmbedReq, creds: ProviderCreds): Promise<EmbedResult>;

  // ---- normalization helpers ----
  mapInstanceStatus(raw: RawInstance): InstanceStatus;
  normalizeMoney(raw: unknown): Money;
}
```

Key rules:

- Adapters return **raw** provider payloads from `list*` and `get*`. A normalization step
  (in catalog-sync / orchestrator) maps raw → canonical and stores the raw blob in JSONB
  for debugging. This keeps mapping logic testable and versionable separately from I/O.
- Optional methods (`?`) let one interface cover both planes. Hetzner has no `listModels`;
  HuggingFace has no `createInstance`. The registry only calls what `planes` advertises.
- Per-provider quirks live **inside** the adapter and never leak upward: Latitude's
  `API-Version` header, Hetzner's `Action` polling, HF's `:provider` model routing,
  Phala's compose-based deploy + `X-API-Key`. See [provider-adapters.md](./provider-adapters.md).

```ts
// registry
export const adapters: Record<ProviderId, ProviderAdapter> = {
  latitude, hetzner, huggingface, phala,
};
```

## 3. Catalog sync (powering listings)

The marketplace never queries providers live — it queries our own `offerings` table.
Reasons: providers have no catalog webhooks, availability shifts constantly, and we want to
search/filter/rank/compare **across** providers in one query.

```mermaid
sequenceDiagram
  participant Cron
  participant Sync as catalog-sync
  participant Adp as adapter
  participant Prov as provider API
  participant DB as Postgres
  Cron->>Sync: every 5–15 min (per provider)
  Sync->>Adp: listOfferings / listRegions / listImages / listModels
  Adp->>Prov: GET catalog endpoints
  Prov-->>Adp: raw payloads
  Adp-->>Sync: RawOffering[]
  Sync->>Sync: normalize → canonical Offering + price (micros)
  Sync->>DB: upsert offerings, mark missing as unavailable
  Sync->>DB: write sync_run (counts, errors, duration)
```

- **Cadence:** offerings/availability every 5–15 min; regions/images hourly; inference
  models + per-provider pricing every few minutes (HF's `GET /v1/models` carries live
  price/latency/throughput worth refreshing often).
- **Diffing:** upsert by `(provider, provider_offering_id)`. Anything not seen in a run is
  flagged `availability=unknown` then `out_of_stock` after N misses — never hard-deleted
  (instances may still reference it).
- **Mapping tables** (`provider_regions`, `provider_images`) translate provider codes to
  our canonical `regions`/`images`. These are partly seeded by sync, partly hand-curated
  (e.g. mapping `fsn1`, `SAO`, `US-West` to canonical regions). See provider-adapters doc.

## 4. Provisioning orchestrator (compute lifecycle)

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> provisioning: orchestrator starts create
  provisioning --> running: poll sees ready
  provisioning --> error: provider failed / timeout
  running --> rebooting: action
  rebooting --> running
  running --> rebuilding: reinstall
  rebuilding --> running
  running --> stopping: power_off
  stopping --> stopped
  stopped --> provisioning: power_on
  running --> deleting: delete
  stopped --> deleting: delete
  deleting --> deleted
  error --> deleting: cleanup
```

- Each `Operation` is a BullMQ job keyed by provider, with bounded concurrency per provider
  (respect rate limits — Hetzner 3600/hr, Latitude 60 GET / 20 write per min).
- Pollers use **exponential backoff** and a per-operation deadline. Compute providers differ:
  Hetzner exposes `progress` 0–100 (surface it directly); Latitude/Phala only expose
  discrete `status` (we synthesize coarse progress). Phala GPU gets a long deadline (hours).
- On terminal state: update `Instance`, close `Operation`, emit webhook, write `audit_event`.
- Idempotency: `POST` accepts an `Idempotency-Key`; the orchestrator never double-creates a
  provider resource for the same operation (store the provider ref before the second attempt).

## 5. Inference gateway (the request plane)

```mermaid
sequenceDiagram
  participant Client
  participant GW as inference-gateway
  participant DB as Postgres
  participant Adp as adapter
  participant Prov as provider (HF / Phala)
  Client->>GW: POST /v1/inference/chat/completions {model, messages, stream}
  GW->>DB: resolve model → route (provider, provider_model_id)
  GW->>GW: check org balance / rate limit
  GW->>Adp: chatCompletion(req, creds)
  Adp->>Prov: POST /v1/chat/completions (OpenAI shape)
  Prov-->>Adp: SSE stream
  Adp-->>GW: ChatChunk*
  GW-->>Client: SSE stream (passthrough)
  GW->>DB: usage_record (tokens in/out, model, price)
```

- Canonical surface is **OpenAI chat completions** — both HF and Phala already speak it, so
  the gateway is mostly a router + auth-swapper + meter. Non-chat tasks (embeddings, image)
  get thin per-task schemas.
- **Model routing:** the `model` field resolves through `inference_models` to a provider
  route. Optional suffix policies (`:cheapest`, `:fastest`, pin `:provider`) map onto HF's
  native routing; for multi-route models we can pick by price/latency from the synced catalog.
- **Metering:** every response emits a `usage_record`. Streaming responses meter on the final
  usage chunk (request `stream_options.include_usage`).
- **Confidential inference (Phala):** responses can carry an attestation artifact; the gateway
  exposes it on a sibling field/endpoint so clients can verify (`proof_of_cloud`). See the
  `confidential` capability flag in the data model.

## 6. Auth & tenancy

- **Dashboard users** authenticate via **Privy** (wallet-first, with optional email/social and
  passkeys). Privy provisions a **non-custodial embedded wallet** (2-of-3 Shamir + TEE) for
  users who don't bring one, which keeps the no-KYC ethos intact and means we never custody
  keys. Privy is the **identity anchor**: its user DID maps to our `User` (`privy_user_id`),
  who is then scoped to an **Organization** (tenant) via **Membership** with a role
  (`owner|admin|member|billing`). Projects subdivide an org for grouping + cost allocation.
  Sessions are Privy auth tokens; the BFF/API verifies them server-side (Privy JWKS) and never
  stores passwords. Funding uses a **deposit → credit balance** model (USDC into the org
  balance), not per-request wallet pulls — so card on-ramps (which would trigger KYC) are not
  required.
- **Programmatic clients** use **platform API keys** (`Authorization: Bearer sk_live_…`),
  hashed at rest, scoped to a project, with optional read-only and IP allowlist (mirrors
  Latitude's own key model). Keys carry scopes (`compute:read`, `compute:write`,
  `inference:invoke`, `billing:read`).
- **Provider credentials** are stored encrypted per platform (our master accounts) and
  optionally **BYO per-org** (a customer brings their own HF/provider key — billed directly
  by the provider, mirrors HF's custom-key mode). `ProviderCredential` resolves at adapter
  call time.

## 7. Cross-cutting concerns

| Concern | Approach |
|---|---|
| **Pricing normalization** | Store every amount as integer **micros** + `currency` + `billing_unit`; keep provider-native currency, convert for display via an FX table. Never float money. |
| **Rate limiting** | Inbound: per-API-key token bucket in Redis (headers `RateLimit-*`). Outbound: per-provider concurrency caps in the worker so we never trip provider limits. |
| **Idempotency** | `Idempotency-Key` on all `POST`s; stored 24h with the response. |
| **Observability** | Structured logs with `request_id`; OpenTelemetry traces spanning api → worker → adapter → provider; `sync_run` + `operation` tables are the audit trail. |
| **Failure isolation** | One provider being down degrades only its offerings (flagged stale) and its provisioning; the gateway can fail over inference to another route. |
| **Secrets** | Provider creds + customer API key hashes in a secrets manager / KMS-encrypted columns. Phala compose env vars are encrypted client-side against the CVM key. |

Next: [data-model.md](./data-model.md) for the concrete schema, then [api.md](./api.md).
