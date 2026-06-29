# Data model

The canonical domain model. These types live in `packages/core` and are the single source
of truth shared by the API, workers, adapters, and the generated SDK. The Postgres schema
below mirrors them.

## 1. Enums (canonical vocabulary)

```ts
export type ProviderId = 'latitude' | 'hetzner' | 'huggingface' | 'phala';

export type Plane = 'compute' | 'inference';

// compute kinds
export type ComputeKind =
  | 'bare_metal' | 'vm' | 'gpu_bare_metal' | 'gpu_vm' | 'confidential_cvm';
// inference kinds
export type InferenceKind =
  | 'serverless_llm' | 'serverless_embedding' | 'serverless_image' | 'serverless_audio';
export type OfferingKind = ComputeKind | InferenceKind;

export type Architecture = 'x86' | 'arm';

export type Availability = 'in_stock' | 'low' | 'out_of_stock' | 'preorder' | 'unknown';

export type InstanceStatus =
  | 'pending' | 'provisioning' | 'running' | 'rebooting' | 'rebuilding'
  | 'stopping' | 'stopped' | 'error' | 'deleting' | 'deleted';

export type OperationType =
  | 'provision' | 'power_on' | 'power_off' | 'reboot' | 'reinstall'
  | 'resize' | 'rescue' | 'delete' | 'deploy_inference';
export type OperationStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';

// how a price is metered
export type BillingUnit =
  | 'hour' | 'month' | 'second' | 'gb_hour'
  | 'token_input' | 'token_output' | 'request' | 'image';

export type CommitTerm = 'on_demand' | 'monthly' | 'reserved';

export type MemberRole = 'owner' | 'admin' | 'member' | 'billing';
```

### Money — the normalization rule

```ts
export interface Money {
  amount_micros: number; // integer; 1_000_000 micros = 1 unit of `currency`
  currency: string;      // ISO 4217, e.g. 'USD', 'EUR'
}
export interface Price {
  unit: BillingUnit;        // what you pay per
  amount: Money;            // price per unit
  term?: CommitTerm;        // on_demand | monthly | reserved
  min_commitment_hours?: number;     // e.g. Phala on-demand GPU = 24
  tax_model?: 'net' | 'gross';       // Hetzner reports net+gross
}
```

> **Rule:** never store money as a float, never mix currencies in a column. Persist
> provider-native currency in `micros`; convert to a display currency at read time via an
> `fx_rate` table. Catalog price differs from invoiced price (Latitude returns decimals in
> catalog but cents on the instance) — always normalize through `Money` at the adapter edge.

## 2. Entity overview

```mermaid
erDiagram
  ORGANIZATION ||--o{ MEMBERSHIP : has
  USER ||--o{ MEMBERSHIP : in
  ORGANIZATION ||--o{ PROJECT : owns
  ORGANIZATION ||--o{ API_KEY : issues
  ORGANIZATION ||--o{ PROVIDER_CREDENTIAL : "BYO keys"
  PROJECT ||--o{ INSTANCE : contains
  PROJECT ||--o{ SSH_KEY : has
  PROVIDER ||--o{ OFFERING : lists
  PROVIDER ||--o{ PROVIDER_REGION : maps
  PROVIDER ||--o{ PROVIDER_IMAGE : maps
  REGION ||--o{ PROVIDER_REGION : "canonical→native"
  IMAGE ||--o{ PROVIDER_IMAGE : "canonical→native"
  OFFERING ||--o{ INSTANCE : "provisioned as"
  OFFERING ||--o{ INFERENCE_MODEL : "is route for"
  INSTANCE ||--o{ OPERATION : "lifecycle of"
  INSTANCE ||--o{ USAGE_RECORD : meters
  INFERENCE_MODEL ||--o{ USAGE_RECORD : meters
  PROJECT ||--o{ USAGE_RECORD : "billed to"
  ORGANIZATION ||--o{ WEBHOOK : registers
```

| Entity | Purpose |
|---|---|
| `Organization` | Tenant / billing account |
| `User`, `Membership` | People + their role in an org |
| `Project` | Grouping + cost-allocation unit within an org |
| `ApiKey` | Platform key for programmatic access (hashed, scoped) |
| `Provider` | A backend we integrate |
| `Region` / `ProviderRegion` | Canonical location ↔ provider-native location code |
| `Image` / `ProviderImage` | Canonical OS image ↔ provider-native image slug |
| `Offering` | A buyable catalog listing (compute SKU **or** inference model) |
| `Instance` | A provisioned compute resource owned by a project |
| `Operation` | An async lifecycle job with a uniform status |
| `SshKey` | Public keys injected at provision time |
| `InferenceModel` | A callable model + its provider route(s) |
| `UsageRecord` | A metered usage line (compute hours or inference tokens) |
| `ProviderCredential` | Encrypted provider creds (platform-owned or BYO per-org) |
| `Webhook` / `WebhookDelivery` | Platform → customer event delivery |
| `AuditEvent`, `SyncRun` | Operational trails |

## 3. The `Offering` shape (the listing)

One table backs the whole marketplace. The discriminator is `plane`; compute rows fill
`specs`, inference rows fill `model`.

```ts
export interface Offering {
  id: string;                 // 'off_...'
  provider: ProviderId;
  provider_offering_id: string;   // native id/slug (for upserts + ordering)
  plane: Plane;
  kind: OfferingKind;
  name: string;               // 'g3.a100.medium', 'meta-llama/Llama-3.3-70B'
  region_id?: string;         // canonical region (compute; null = global/inference)

  // compute specs (null for inference)
  specs?: {
    vcpu: number; memory_gb: number; arch: Architecture;
    disks: { size_gb: number; type: 'ssd' | 'nvme' | 'hdd'; count: number }[];
    gpu?: { model: string; count: number; vram_gb: number; interconnect?: string };
  };

  // inference model metadata (null for compute)
  model?: {
    context_length?: number;
    modalities: ('text' | 'image' | 'audio' | 'embedding')[];
    supports_tools?: boolean;
    supports_structured_output?: boolean;
    throughput_tps?: number;        // synced live where available (HF)
    first_token_latency_ms?: number;
  };

  capabilities: {
    confidential: boolean;      // TEE / attested (Phala)
    supports_user_data?: boolean;
    supports_raid?: boolean;
  };
  availability: Availability;
  stock_detail?: string;        // raw provider stock level
  images?: string[];            // canonical image ids provisionable on this offering
  prices: Price[];              // may carry hour + month + reserved variants
  raw: unknown;                 // untouched provider payload (JSONB)
  last_synced_at: string;
}
```

## 4. Postgres schema (abridged DDL)

Uses `text` ids with type prefixes (`off_`, `inst_`, `op_`). JSONB for flexible/raw fields.
Drizzle or Prisma both fit; raw SQL shown for clarity.

```sql
-- ── tenancy ──────────────────────────────────────────────
create table organizations (
  id            text primary key,            -- 'org_...'
  name          text not null,
  balance_micros bigint not null default 0,  -- prepaid credit, USD micros
  created_at    timestamptz not null default now()
);
create table users (
  id text primary key,                         -- 'user_...'
  privy_user_id text unique not null,          -- Privy DID — the external identity / auth anchor
  email citext unique, name text,              -- email optional: wallet-only login is supported
  wallet_address text,                         -- primary embedded/linked wallet (lowercased)
  created_at timestamptz not null default now()
);
-- Credentials live in Privy (non-custodial embedded wallet or linked external wallet);
-- we store no passwords. Map Privy user DID → this row on first authenticated request.
create table memberships (
  org_id text not null references organizations(id),
  user_id text not null references users(id),
  role text not null,                         -- MemberRole
  primary key (org_id, user_id)
);
create table projects (
  id text primary key,                        -- 'proj_...'
  org_id text not null references organizations(id),
  name text not null, slug text not null,
  created_at timestamptz not null default now(),
  unique (org_id, slug)
);
create table api_keys (
  id text primary key,                        -- 'key_...'
  org_id text not null references organizations(id),
  project_id text references projects(id),
  name text not null,
  hashed_secret text not null,                -- sha256, never store plaintext
  prefix text not null,                       -- 'sk_live_abcd' shown in UI
  scopes text[] not null default '{}',
  read_only boolean not null default false,
  ip_allowlist cidr[],
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- ── catalog ──────────────────────────────────────────────
create table providers (
  id text primary key,                        -- ProviderId
  name text not null, planes text[] not null, status text not null default 'healthy'
);
create table regions (
  id text primary key,                        -- 'reg_us_east'
  name text not null, country char(2), city text, continent text,
  lat double precision, lon double precision
);
create table provider_regions (
  provider text not null references providers(id),
  provider_code text not null,                -- 'fsn1' | 'SAO' | 'us-west'
  region_id text not null references regions(id),
  primary key (provider, provider_code)
);
create table images (
  id text primary key,                        -- 'img_ubuntu_22_04'
  family text not null, version text, arch text,   -- 'ubuntu','22.04','x86'
  display_name text not null
);
create table provider_images (
  provider text not null references providers(id),
  provider_slug text not null,                -- 'ubuntu-24.04' | 'ubuntu_22_04_x64_lts'
  image_id text not null references images(id),
  primary key (provider, provider_slug)
);
create table offerings (
  id text primary key,                        -- 'off_...'
  provider text not null references providers(id),
  provider_offering_id text not null,
  plane text not null,                         -- Plane
  kind text not null,                          -- OfferingKind
  name text not null,
  region_id text references regions(id),
  specs jsonb,                                 -- compute
  model jsonb,                                 -- inference
  capabilities jsonb not null default '{}',
  availability text not null default 'unknown',
  stock_detail text,
  images text[],                               -- canonical image ids
  prices jsonb not null default '[]',          -- Price[]
  raw jsonb,
  last_synced_at timestamptz not null default now(),
  unique (provider, provider_offering_id)
);
create index on offerings (plane, kind, availability);
create index on offerings (region_id);
create index on offerings using gin (specs);   -- filter by gpu model, ram, etc.

-- ── compute lifecycle ────────────────────────────────────
create table instances (
  id text primary key,                        -- 'inst_...'
  project_id text not null references projects(id),
  offering_id text not null references offerings(id),
  provider text not null references providers(id),
  provider_instance_id text,                  -- set once provider returns it
  name text not null,
  status text not null default 'pending',     -- InstanceStatus
  region_id text references regions(id),
  image_id text references images(id),
  status_detail text,
  ipv4 inet, ipv6 inet,
  specs_snapshot jsonb,                        -- frozen at order time
  price_snapshot jsonb,                        -- Price frozen at order time
  labels jsonb not null default '{}',
  confidential boolean not null default false,
  attestation jsonb,                           -- Phala TEE quote/measurements
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on instances (project_id, status);

create table operations (
  id text primary key,                        -- 'op_...'
  instance_id text references instances(id),
  project_id text not null references projects(id),
  type text not null,                          -- OperationType
  status text not null default 'queued',       -- OperationStatus
  progress smallint not null default 0,        -- 0..100
  provider_ref jsonb,                          -- provider action/job handle
  error jsonb,                                 -- {code, message}
  idempotency_key text,
  created_at timestamptz not null default now(),
  started_at timestamptz, finished_at timestamptz,
  unique (project_id, idempotency_key)
);
create index on operations (status) where status in ('queued','running');

create table ssh_keys (
  id text primary key, project_id text not null references projects(id),
  name text not null, public_key text not null, fingerprint text not null,
  created_at timestamptz not null default now()
);

-- ── inference ────────────────────────────────────────────
create table inference_models (
  id text primary key,                         -- 'model_...'
  canonical_name text not null,                -- 'llama-3.3-70b-instruct'
  display_name text not null,
  modalities text[] not null,
  context_length int,
  capabilities jsonb not null default '{}',
  unique (canonical_name)
);
-- a model can be served by multiple provider routes; gateway picks one
create table inference_routes (
  id text primary key,
  model_id text not null references inference_models(id),
  provider text not null references providers(id),
  provider_model_id text not null,             -- HF repo id / Phala model
  offering_id text references offerings(id),
  price_input jsonb, price_output jsonb,       -- Money per token
  status text not null default 'live',         -- live | degraded | offline
  throughput_tps double precision, latency_ms int,
  unique (model_id, provider, provider_model_id)
);

-- ── metering & billing ───────────────────────────────────
create table usage_records (
  id text primary key,
  org_id text not null references organizations(id),
  project_id text not null references projects(id),
  plane text not null,
  source_id text not null,                     -- instance_id or model_id
  unit text not null,                          -- BillingUnit
  quantity numeric not null,                   -- hours, tokens, requests
  unit_price jsonb not null,                   -- Money
  amount_micros bigint not null,               -- quantity * unit_price
  currency text not null,
  occurred_at timestamptz not null,
  metadata jsonb                               -- {tokens_in, tokens_out, provider, ...}
);
create index on usage_records (org_id, occurred_at);
create index on usage_records (project_id, occurred_at);

-- ── integrations & ops ───────────────────────────────────
create table provider_credentials (
  id text primary key,
  org_id text references organizations(id),    -- null = platform-owned master creds
  provider text not null references providers(id),
  label text, encrypted_secret bytea not null, -- KMS-encrypted
  billing_mode text not null default 'platform', -- 'platform' | 'byo'
  created_at timestamptz not null default now()
);
create table webhooks (
  id text primary key, org_id text not null references organizations(id),
  url text not null, secret text not null, events text[] not null,
  active boolean not null default true
);
create table webhook_deliveries (
  id text primary key, webhook_id text not null references webhooks(id),
  event text not null, payload jsonb not null,
  status text not null, attempts int not null default 0,
  next_retry_at timestamptz, created_at timestamptz not null default now()
);
create table sync_runs (
  id text primary key, provider text not null, kind text not null,  -- 'offerings'...
  started_at timestamptz not null, finished_at timestamptz,
  upserted int, marked_stale int, errors jsonb, ok boolean
);
create table audit_events (
  id text primary key, org_id text, actor text, action text not null,
  resource_type text, resource_id text, metadata jsonb,
  created_at timestamptz not null default now()
);
```

## 5. Modeling notes & decisions

- **One `offerings` table for both planes.** The marketplace UI wants to filter/sort/compare
  across compute and inference uniformly; a discriminated row with `specs` *or* `model` JSONB
  is simpler than two tables joined at the UI. GIN index on `specs` powers GPU/RAM filters.
- **Snapshots on `instances`.** `specs_snapshot` + `price_snapshot` freeze what the customer
  ordered, so later catalog/price changes don't rewrite history or billing.
- **`Operation` is provider-agnostic.** `provider_ref` (JSONB) holds whatever the provider
  needs to be re-polled (Hetzner action id, Latitude server id, Phala cvm id). `progress` is
  real where the provider gives it (Hetzner) and synthesized otherwise.
- **Inference = model + routes.** A canonical model can have several provider routes (HF can
  itself route to many backends; Phala offers some too). The gateway chooses a route by
  policy (`cheapest`/`fastest`/pinned). Prices live on the route, refreshed by sync.
- **Deployed (dedicated) inference** = an `Instance` of kind `gpu_vm`/`confidential_cvm`
  running vLLM, plus an `inference_route` pointing at that instance's endpoint. This unifies
  "I rented a GPU and serve a model" with "I call serverless inference."
- **Soft-delete instances** (`deleted_at`) — usage history and invoices reference them.
- **BYO credentials** flip `provider_credentials.billing_mode` to `byo`; metering then records
  usage for visibility but does not charge the org's balance.

Next: [api.md](./api.md).
