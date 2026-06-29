-- Obscura — identity, tenancy & RBAC schema (canonical DDL).
--
-- Privy is the identity provider; this database is the source of truth for users,
-- organizations, roles and projects. It coexists with the catalog / instance /
-- usage tables documented in docs/data-model.md (those are NOT created here —
-- this file is scoped to the auth/tenancy domain).
--
-- Apply with:  psql "$DATABASE_URL" -f apps/api/db/schema.sql
-- (The app can also auto-create these tables in dev via OBSCURA_DB_AUTO_CREATE=1.)

create extension if not exists citext;

-- Auto-maintain updated_at on row updates.
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ── organizations: the tenant / billing account ──────────────────────────────
create table if not exists organizations (
  id             text primary key,                 -- 'org_...'
  name           text not null,
  slug           citext unique not null,
  balance_micros bigint not null default 0,        -- prepaid USDC credit, USD micros
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
drop trigger if exists organizations_set_updated_at on organizations;
create trigger organizations_set_updated_at before update on organizations
  for each row execute function set_updated_at();

-- ── users: one row per Privy identity ────────────────────────────────────────
create table if not exists users (
  id             text primary key,                 -- 'user_...'
  privy_user_id  text unique not null,             -- Privy DID (did:privy:...) — the auth anchor
  email          citext unique,                    -- optional: wallet-only login is supported
  name           text,
  wallet_address text,                             -- primary embedded/linked wallet (lowercased)
  avatar_url     text,
  last_login_at  timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
drop trigger if exists users_set_updated_at on users;
create trigger users_set_updated_at before update on users
  for each row execute function set_updated_at();

-- ── memberships: user ↔ org with a role — the RBAC core ──────────────────────
-- A user can belong to many orgs with a different role in each.
create table if not exists memberships (
  org_id     text not null references organizations(id) on delete cascade,
  user_id    text not null references users(id) on delete cascade,
  role       text not null default 'member'
             check (role in ('owner', 'admin', 'member', 'billing')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index if not exists memberships_user_idx on memberships (user_id);

-- ── projects: grouping + cost allocation within an org ───────────────────────
create table if not exists projects (
  id         text primary key,                     -- 'proj_...'
  org_id     text not null references organizations(id) on delete cascade,
  name       text not null,
  slug       citext not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, slug)
);
drop trigger if exists projects_set_updated_at on projects;
create trigger projects_set_updated_at before update on projects
  for each row execute function set_updated_at();
create index if not exists projects_org_idx on projects (org_id);

-- ── api_keys: programmatic access (hashed, never plaintext) ───────────────────
create table if not exists api_keys (
  id            text primary key,                  -- 'key_...'
  org_id        text not null references organizations(id) on delete cascade,
  project_id    text references projects(id) on delete set null,
  name          text not null,
  hashed_secret text not null,                     -- sha256 of the secret
  prefix        text not null,                     -- 'sk_live_abcd…' shown in the UI
  scopes        text[] not null default '{}',      -- compute:read, compute:write, inference:invoke, …
  read_only     boolean not null default false,
  last_used_at  timestamptz,
  created_at    timestamptz not null default now(),
  revoked_at    timestamptz
);
create index if not exists api_keys_org_idx on api_keys (org_id);
create unique index if not exists api_keys_prefix_idx on api_keys (prefix);

-- ── audit_logs: who changed what (esp. role/membership changes) ──────────────
create table if not exists audit_logs (
  id         bigint generated always as identity primary key,
  org_id     text references organizations(id) on delete set null,
  actor_id   text references users(id) on delete set null,
  action     text not null,                        -- 'member.role_changed', 'project.created', …
  target     text,                                 -- affected entity id
  metadata   jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_org_idx on audit_logs (org_id, created_at desc);
