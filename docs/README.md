# server-hosting-dash — documentation

A platform to **order servers and GPUs, and host / call LLMs**, aggregating multiple
infrastructure providers behind one normalized API and one dashboard.

> Product codename used throughout these docs: **the platform**. Public API base path: `/v1`.

## The core idea: two planes

The providers we integrate do not belong to one category. They split into two planes,
and almost every design decision follows from this split.

| Plane | What the user does | Providers | Billing | Lifecycle |
|---|---|---|---|---|
| **`compute`** | Order a machine, get a handle, deploy onto it | Latitude.sh, Hetzner Cloud, Phala (CVMs) | per hour / month | async: `provisioning → running → deleted` |
| **`inference`** | Call an endpoint, pay per use, no machine to manage | HuggingFace Inference Providers, Phala Confidential AI | per token / request | stateless request/response |

"Host an LLM" spans both: rent a GPU instance (compute) and run vLLM on it, **or** call a
managed inference endpoint (inference). We model both and let the dashboard present them
side by side.

## Documentation map

| Doc | Contents |
|---|---|
| [architecture.md](./architecture.md) | System architecture, services, the adapter pattern, async/polling model, data flow, sequence diagrams |
| [data-model.md](./data-model.md) | Canonical entities, enums, Postgres schema, relationships |
| [api.md](./api.md) | The unified Platform API — auth, conventions, every endpoint, schemas, errors, webhooks |
| [provider-adapters.md](./provider-adapters.md) | `ProviderAdapter` interface + per-provider mapping tables (regions, images, lifecycle, pricing) |
| [frontend.md](./frontend.md) | Frontend architecture, routing, page-by-page spec, component library, key UX flows, design system |

## Recommended tech stack

These are recommendations, not constraints. The API and data-model docs are largely
stack-agnostic; the frontend doc assumes Next.js + shadcn/ui.

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript end-to-end | One language across API, workers, frontend; shared types package |
| API service | Hono or Fastify (Node) | Lightweight REST, streaming support for inference proxy |
| Background work | BullMQ on Redis | Catalog sync + provisioning pollers are long-running jobs, not request-scoped |
| Database | PostgreSQL | Relational catalog + instances + billing; JSONB for raw provider payloads |
| Cache / queue | Redis | Job queue, rate-limit buckets, catalog read cache, SSE pub/sub |
| Auth | Privy (embedded wallets + auth) | Wallet-first / social login with non-custodial embedded wallets for the dashboard; platform API keys for programmatic access |
| Frontend | Next.js (App Router) | Server components for listings, route handlers for BFF, streaming UI |
| UI kit | shadcn/ui + Tailwind | Composable primitives, owns the design system |
| Server state | TanStack Query | Caching, polling operations, optimistic updates |
| Charts | Recharts | Metrics + usage dashboards |

## Suggested monorepo layout

```
server-hosting-dash/
├─ apps/
│  ├─ api/              # Hono REST service (public /v1 API)
│  ├─ worker/           # BullMQ workers: catalog-sync, orchestrator, metering
│  └─ web/              # Next.js dashboard
├─ packages/
│  ├─ core/             # domain types + enums (shared by all)  ← canonical model
│  ├─ adapters/         # ProviderAdapter impls: latitude, hetzner, huggingface, phala
│  ├─ db/               # Postgres schema + migrations + query layer (Drizzle/Prisma)
│  └─ sdk/              # generated TS client for the Platform API (used by web)
└─ docs/                # you are here
```

## How the pieces talk

```mermaid
flowchart LR
  U[Dashboard / API clients] --> API[Platform API /v1]
  API --> DB[(Postgres)]
  API --> Q[Redis / BullMQ]
  Q --> SYNC[Catalog sync workers]
  Q --> ORCH[Provisioning orchestrator]
  API --> INF[Inference gateway]
  SYNC --> ADP[Adapter layer]
  ORCH --> ADP
  INF --> ADP
  ADP --> P1[Latitude.sh]
  ADP --> P2[Hetzner]
  ADP --> P3[HuggingFace]
  ADP --> P4[Phala]
```

Read [architecture.md](./architecture.md) next.
