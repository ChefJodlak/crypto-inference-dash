# Frontend

The dashboard. Built on **Next.js (App Router) + shadcn/ui + Tailwind + TanStack Query**,
talking to the [Platform API](./api.md) through the generated SDK (`packages/sdk`).

Three product areas map to the two planes:

1. **Marketplace** — browse & compare offerings across all providers (both planes).
2. **Servers** — provision and manage compute instances.
3. **Inference** — call models (playground + keys), manage deployments, watch usage.

## 1. Architecture & data flow

```mermaid
flowchart LR
  subgraph Next.js
    RSC[Server Components] -->|read catalog| SDK
    RH[Route handlers / BFF] -->|auth, stream proxy| SDK
    CC[Client Components] -->|TanStack Query| RH
    CC -->|SSE: operations, chat| RH
  end
  SDK -->|/v1| API[Platform API]
```

- **Server Components** render catalog/list pages (offerings, instances) — fast first paint,
  data fetched on the server with the SDK, filters read from URL search params.
- **Client Components** own anything interactive/live: deploy wizard, operation progress,
  chat playground, metrics. They use **TanStack Query** for caching + polling and **SSE** for
  live operation/chat streams.
- A thin **BFF layer** (Next route handlers) verifies the **Privy** auth token (JWKS), attaches
  the platform API key/JWT, and proxies SSE streams (chat, operation events) so secrets never
  reach the browser.
- **Auth:** **Privy** (`@privy-io/react-auth`) — wallet-first login with optional email/social
  + passkeys, and non-custodial embedded wallets. `PrivyProvider` wraps the app; `usePrivy()`
  exposes `ready/authenticated/user/login/logout`. Org/project context lives in a layout
  provider; every query is scoped to the active project.

### State strategy

| State | Tool |
|---|---|
| Server data (offerings, instances, models, usage) | TanStack Query (keyed by filters/project) |
| Live operation progress, chat tokens | SSE → query cache updates |
| Filter/sort/pagination | **URL search params** (shareable, server-rendered) |
| Multi-step deploy wizard | Local Zustand store (ephemeral) |
| Auth / active org / project | Privy (`usePrivy`) + React context |
| Toasts, dialogs | shadcn `sonner` + local component state |

## 2. Routes

```
app/
├─ login                         # Privy login (wallet-first / social), then → dashboard
├─ (auth)/onboarding             # post-signup: create org, name workspace
├─ (dashboard)/
│  ├─ layout.tsx                 # sidebar, org/project switcher, balance, command palette
│  ├─ page.tsx                   # overview: spend, active servers, recent operations
│  ├─ marketplace/
│  │  ├─ page.tsx                # listings: filters + grid/table + compare
│  │  └─ [offeringId]/page.tsx   # offering detail + "Deploy" / "Use model"
│  ├─ servers/
│  │  ├─ page.tsx                # instances table
│  │  ├─ new/page.tsx            # deploy wizard
│  │  └─ [id]/                   # overview · metrics · console · networking · activity · settings
│  ├─ inference/
│  │  ├─ page.tsx                # model catalog
│  │  ├─ playground/page.tsx     # chat playground
│  │  ├─ deployments/page.tsx    # dedicated endpoints
│  │  ├─ keys/page.tsx           # inference API keys
│  │  └─ usage/page.tsx          # token usage & cost
│  ├─ operations/page.tsx        # activity log (all async jobs)
│  ├─ ssh-keys/page.tsx
│  ├─ usage/page.tsx             # unified billing & usage dashboards
│  └─ settings/                  # org, members, billing, provider creds (BYO), webhooks, api-keys
```

## 3. Marketplace (listings)

The cross-provider catalog browser — the front door of the product.

**Layout:** left **filter rail**, main **results** (toggle grid ⇄ table), sticky **compare** tray.

**Filters** (drive `GET /v1/offerings`, synced to URL):
- Plane toggle: **Compute** / **Inference** (changes the entire filter set + result card).
- Compute: provider, kind (bare metal / VM / GPU), GPU model + min VRAM, vCPU, RAM, disk,
  arch (x86/arm), region, **confidential (TEE)**, availability, price range, billing term.
- Inference: modality, tools/structured-output support, context length, confidential,
  price (per Mtok), sort by throughput/latency/price.

**Compute offering card** — provider logo, name, a row of `SpecBadge`s (cores, RAM, disk,
`GpuBadge` "1× A100 80GB"), `RegionPill`, `AvailabilityBadge` (in stock / low / preorder),
`PriceTag` ("$1.50/hr · $750/mo"), `ConfidentialBadge` if TEE, **Compare** checkbox, **Deploy** CTA.

**Inference model card** — model name, `ModalityBadge`s, context length, "supports tools",
per-Mtok in/out price, best route's throughput/latency, **Try in playground** / **Get API**.

**Compare view** — select up to 4 → side-by-side spec/price/availability table; the
normalized model makes Latitude-bare-metal vs Phala-CVM vs Hetzner-VM directly comparable.

> Because the catalog is synced server-side, the listing page is a Server Component: filters
> in the URL → server fetch → fast paint, no client waterfall.

## 4. Servers (compute management)

### Instances table (`/servers`)
Columns: name, `ProviderLogo`, `InstanceStatusBadge`, region, specs summary, IP, `PriceTag`,
created. Row actions (power, reboot, open, destroy). Filter by status/provider/project.
Live status via SSE so badges update as operations progress.

### Deploy wizard (`/servers/new`)
Stepper (state in Zustand):
1. **Choose offering** — prefilled if arriving from marketplace; else inline picker with the
   same filters.
2. **Configure** — name, region (if not fixed), **OS image** (filtered to the offering's
   provisionable images), SSH keys, cloud-init/user-data, options (RAID, IPv4/IPv6, and for
   Phala a **docker-compose / vLLM model** field), labels, billing term.
3. **Review & deploy** — summary + price estimate → `POST /v1/instances` with an
   `Idempotency-Key`.
4. **Provisioning** — redirect to the instance page showing the `OperationTimeline` driven by
   the operation SSE stream (`pending → provisioning → running`). Honest about slow providers:
   Phala GPU shows a "this can take hours" state, not a spinner that looks stuck.

### Instance detail (`/servers/[id]`) — tabs
- **Overview** — status, IPs, specs, price, region, labels; quick actions.
- **Metrics** — `MetricsChart` (Recharts) from `/metrics` (CPU/net/disk).
- **Console / Access** — root credentials / console URL from `/credentials` (revealed on
  click, audited).
- **Networking** — IPs, firewall (where supported).
- **Activity** — operations for this instance (`OperationTimeline`).
- **Settings** — rename, labels, reinstall, resize, **destroy** (confirm dialog; offer
  Latitude's "delete at cycle end" where available).
- **Attestation** (confidential instances only) — `proof_of_cloud`, MRTD/RTMR measurements,
  verify button.

## 5. Inference management

### Model catalog (`/inference`)
Same data as the marketplace inference plane, presented for *use*: searchable list with
routes, price, capabilities. Each model → "Try in playground" or "Show code" (copyable
OpenAI-style snippet pointing at `/v1/inference/chat/completions`).

### Playground (`/inference/playground`)
- Model picker + **route policy** selector (`auto / cheapest / fastest / pin provider`).
- Streaming chat (SSE passthrough via BFF), param controls (temperature, max tokens, tools,
  JSON mode), system prompt.
- Live **cost meter** (tokens × route price) and the **resolved route** badge.
- **Confidential toggle** — restrict to TEE routes; show the `AttestationBadge` + verify link
  on responses from Phala.
- "View code" drawer generates the equivalent API call.

### API keys (`/inference/keys`)
Create/revoke platform keys scoped to `inference:invoke`; create shows the secret **once**.
Per-key usage sparkline.

### Deployments (`/inference/deployments`)
For dedicated endpoints: deploy a model onto a GPU/CVM (`POST /v1/inference/deployments`),
list endpoints with status/replicas/cost, and a private base URL once `ready`. Backed by a
compute instance — links through to the underlying server.

### Usage (`/inference/usage`)
Token usage and cost over time, grouped by model/provider; powered by `GET /v1/usage`.

## 6. Cross-cutting screens

- **Overview / home** — spend this cycle, active servers, running operations, quick deploy,
  provider health.
- **Operations** — global activity log; click any op for its timeline + error detail.
- **Usage & billing** — unified spend across both planes (compute hours + inference tokens),
  grouped by project/provider/plane; balance + invoices.
- **Settings → providers** — BYO provider credentials (billing mode `byo`), per-provider
  health/limits.
- **Settings → team** — members/roles, projects, webhooks, audit log.

## 7. Component library

Built from shadcn primitives (`Button`, `Card`, `Table`, `Dialog`, `Sheet`, `Tabs`,
`Command`, `Select`, `Form`, `Badge`, `Tooltip`, `sonner`). Domain components:

| Component | Used in | Notes |
|---|---|---|
| `OfferingCard` / `OfferingTable` | marketplace, wizard | compute + inference variants |
| `OfferingFilters` | marketplace | URL-synced; plane-aware |
| `CompareTray` / `CompareTable` | marketplace | up to 4 offerings |
| `SpecBadge`, `GpuBadge`, `PriceTag`, `RegionPill` | everywhere | price formats `Money` micros |
| `AvailabilityBadge`, `InstanceStatusBadge` | listings, servers | color-coded enum states |
| `ConfidentialBadge` / `AttestationBadge` | TEE offerings/instances | links to verification |
| `ProviderLogo` | everywhere | provider identity |
| `DeployWizard` (+ steps) | `/servers/new` | Zustand-backed |
| `OperationTimeline` | instance detail, operations | consumes SSE; shows real/synthetic progress |
| `MetricsChart`, `UsageChart` | metrics, usage | Recharts |
| `ChatPlayground` | inference | streaming + cost meter + route badge |
| `CodeSnippet` | model catalog, playground | OpenAI-style copyable client code |
| `BalanceWidget`, `ProjectSwitcher`, `CommandPalette` | layout | |

## 8. Key UX principles

- **Async is honest.** Every provision/action is a tracked operation with a visible timeline.
  Never fake "instant" — show queued → provisioning → running, and set expectations for slow
  providers (Phala GPU: hours). Optimistically reflect the new status, reconcile via SSE.
- **One mental model across providers.** A user filters by "1× H100, 80GB, in stock, under
  $4/hr" and sees Latitude, Phala (and any future GPU provider) ranked together — the
  normalization work pays off here.
- **Price is always normalized and explicit.** `PriceTag` renders `Money` to the user's
  display currency, shows the unit (`/hr`, `/mo`, `/Mtok`), and flags commitments (Phala 24h
  min, reserved terms).
- **Confidential is a first-class filter and badge**, not a footnote — it's a real
  differentiator and a buying criterion.
- **The marketplace and management share the catalog.** Deploy starts from a listing;
  the wizard reuses the same filters and cards. No duplicate concepts.

## 9. Build order (suggested)

1. Auth + layout + project switcher (Privy: `PrivyProvider` + an `AuthGate` on the dashboard).
2. Marketplace listings (Server Component + filters) against `/v1/offerings` — read-only,
   high value, validates the catalog.
3. Servers list + deploy wizard + operation timeline (the first write path).
4. Instance detail (metrics, actions, destroy).
5. Inference catalog + playground (streaming).
6. Usage/billing + settings (keys, BYO creds, webhooks).

Reference: [api.md](./api.md) for endpoints, [data-model.md](./data-model.md) for shapes.
