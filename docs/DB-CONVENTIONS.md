# NASAQ — Database conventions (Phase 0)

Applies to every new migration from 0007 on. Principle: **the database enforces tenancy and authorization; the app never does.**

## 1. Tenancy
- Every business table has `org_id uuid not null references organizations(id)`; client-scoped tables also `client_id`.
- **Tenant-aware foreign keys:** a child row references its parent with a composite key, e.g. `foreign key (org_id, client_id) references clients (org_id, id)` (parent has `unique (org_id, id)`). A row can therefore never point at another tenant's parent, whatever the app sends.
- **Cross-tenant reference prevention** for JSONB `records`: `client_id` must satisfy the same composite FK; ids found *inside* `data` are validated by the importer/RPC, never trusted.
- Policies use the helpers only (`is_org_member`, `has_org_role`, later `has_client_access`, `has_perm`). No policy may read `profiles.role`; platform power = `platform_super_admins` only (`is_platform_admin()`), and it never grants access to tenant business rows.

## 2. Identifiers
- Primary key `id uuid default gen_random_uuid()`. **Legacy text ids** from the localStorage app are kept: relational tables get `legacy_id text` with `unique (org_id, legacy_id)`; generic `records` keep the original text id as the key `(org_id, collection, id)`. (Legacy ids come from `Math.random`, so they are unique only inside one tenant.)
- Users are referenced as `uuid references auth.users(id)` with an explicit `on delete` rule (`set null` for authorship, `cascade` for ownership of private data).

## 3. Timestamps, ownership, lifecycle
- `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()` + trigger `set_updated_at()`; `created_by` / `updated_by uuid` where authorship matters.
- **Immutable columns** (`id`, `org_id`, `user_id`/owner keys, `created_at`) are protected by a `before update` trigger that raises `immutable_field` (works even for service_role).
- Records: `deleted_at timestamptz` (soft delete) for user-facing data; legal/financial rows are never hard-deleted by app users. Retention is configurable (default suggestion 90 days after account expiry) and enforced by a server job, not by the browser.
- Optimistic concurrency: `version int not null default 1`, updates are `where id = $1 and version = $2`; a 0-row result = conflict → the UI reloads, never last-write-wins silently.

## 4. Audit
- One table `audit_log` (append-only; a trigger refuses update/delete except the FK `set null`). Written only by `write_audit()` (SECURITY DEFINER) from triggers/RPCs. Never put client content in `details` (platform admins can read `org.*`/`platform.*` entries).
- Audit: membership changes, invitations, ownership transfer, org status, limits; later contracts, finance, subscriptions, deletes.

## 5. Money
- `numeric(14,2)` amounts + `currency char(3)` (ISO 4217). **`NULL` = unknown, never 0** (same rule as the app). Rates/percentages `numeric(7,4)`. Fixed/contractual and estimated amounts are separate columns. No float/double.

## 6. JSONB
- Used for flexible marketing/strategy documents, templates, custom fields. Always `jsonb_typeof(data) = 'object'` check; shape validated by Zod in the app **and** by the import RPC; indexed only on the keys that are queried (`gin` for containment, expression indexes for hot keys). Anything filtered/aggregated across rows, joined, access-controlled differently or legally binding becomes a relational column/table.

## 7. Indexing
- Index every foreign key and every `(org_id, …)` access path (`org_id` first). Partial indexes for status filters (`where status = 'active'`). Unique indexes carry business rules (one pending invitation per org+email).

## 8. Migrations
- File name `NNNN_snake_case.sql`, strictly increasing, **never edited after it may have been applied** (fix forward with a new file). Idempotent where possible (`if not exists`, `create or replace`, `drop policy if exists`). Prerequisite checks at the top (`do $$ … raise exception …`). Additive first; destructive steps need explicit approval and a backup.
- Applied state is not recorded by Supabase when SQL is run by hand → each migration ends with `insert into schema_migrations_manual`, and `supabase/staging/migration-state.sql` reports the real history.
- Every table: RLS enabled, `revoke all … from anon`, explicit minimal `grant`s (new tables are **not** auto-granted on this project), column-level grants where only some columns are user-editable.
- Obsolete drafts live in `supabase/archive/` and are never applied.
