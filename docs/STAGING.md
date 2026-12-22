# NASAQ — Staging environment: preparation & deployment instructions

Status: **prepared, not executed.** The staging project reference has not been supplied (the message contained the placeholder `YOUR_STAGING_PROJECT_REF`) and a project reference alone gives no database access. Nothing here has been run against any Supabase project.

## Rules
- Staging is **separate**: its own project, URL, keys, secrets. Never copy production secrets or real customer data into it; use synthetic users only.
- Migrations are rehearsed on staging first. Production only after staging is green **and** you approve.
- Before running anything, confirm the target: Dashboard top-left shows the project name; the URL contains the project ref. The ref of production is `cztopbfkdpxdpblectiy` — if that appears in the URL you are on production, stop.

## 1. Environment configuration
`cp .env.staging.example .env.staging` and fill the staging URL + publishable key (public values only), then `npm run build:staging` → static `dist/` for a Netlify *branch deploy*. Production keeps its own `.env.production`/Netlify variables. Add the staging site URL in staging *Authentication → URL Configuration*.

## 2. Extensions (staging)
`vector` (Dashboard → Database → Extensions → enable `vector` in schema `extensions`) — needed only for 0005. `pgcrypto` is **not** required (UUIDs use `gen_random_uuid()`, hashing uses built-in `sha256`).

## 3. Migration order (SQL Editor, one file at a time, read the result)
0. Read-only: run `supabase/staging/migration-state.sql` — on a fresh project every row says `NOT APPLIED`.
1. `0002_platform_brand.sql`
2. `0003_ai_chat_phase1.sql`
3. `0004_ai_chat_grants.sql`
4. `0005_knowledge_base.sql` (needs `vector`; creates private bucket `kb-files`)
5. `0006_organizations_roles.sql`
6. `0007_org_security_revision.sql`
`0001` is obsolete and archived (`supabase/archive/`) — never run it.
After each file run `migration-state.sql` again; after 0007 run `supabase/staging/validate.sql` (**every row must be `OK`**).

## 4. Authentication (staging)
Email provider on; for tests turn **Confirm email** off *or* use confirmed users created in the dashboard (invitation acceptance requires a confirmed e-mail, as in production). Site URL = staging site; redirect URLs = staging site only. Rate limits left at defaults.

## 5. Storage
Bucket `kb-files` private, 20 MB limit (created by 0005). Policies: a user can only touch the folder named with their own user id. No public buckets in staging.

## 6. Edge Functions
Deploy `ai-chat` and `kb` from Git (`supabase functions deploy ai-chat kb --project-ref <STAGING_REF>` from your machine, or the dashboard). Others (`analyze-brief`, `dispatch-notifications`, `run-reminders`, `whatsapp-webhook`) stay undeployed.
Secrets (names only — set values yourself in *Edge Functions → Secrets*, use a **separate staging OpenAI key with a low spend limit**): `OPENAI_API_KEY`, `AI_PROVIDER=openai`, `AI_MODEL`, `ALLOWED_ORIGIN=<staging site URL>`. No other secrets are needed for Phase 0.

## 7. Synthetic data
Create 4 users in *Authentication → Users* (Auto-confirm): `qa-owner-a@example.test`, `qa-owner-b@example.test`, `qa-member-a@example.test`, `qa-platform@example.test`. Passwords: generate and keep in your password manager. Make the platform admin **in SQL Editor only**:
```sql
insert into platform_super_admins(user_id) select id from auth.users where email = 'qa-platform@example.test';
```

## 8. Staging acceptance tests (what is implemented vs blocked)
| Test | Where it runs today | Status |
|---|---|---|
| Unit tests (199 original + new) | vitest, this repo | ✅ run |
| RLS / role / invitation / limit / ownership / immutability / platform-admin isolation | **local simulation** (pglite) `tests/db-org-security.test.ts` | ✅ run |
| Concurrency (parallel org creation, single-use token, parallel transfers, two owners leaving) + SQL scripts | **real local PostgreSQL 16** `tests-pg/` (`npm run test:pg`) | ✅ run |
| Same checks through the real Supabase stack (PostgREST + Auth JWTs + RLS + Storage policies) | **staging** | ⛔ **blocked** — needs the staging project + your approval; to be written as `tests-staging/` once access is provided (the suite refuses to run against the production ref) |
| Storage policy test (user A cannot read/write user B's folder) | staging | ⛔ blocked |
| Edge Function auth (no JWT → 401, other user's conversation → denied) | staging | ⛔ blocked |
| Client portal authorization | — | ⛔ not implemented (portal is redesigned in a later phase) |
| Data-migration integrity (localStorage → Supabase) | — | ⛔ not implemented (Phase 1+) |
| Playwright E2E | local dev server, Supabase blocked | ✅ run (`npm run e2e`) |

## 9. Manual smoke on staging (10 minutes)
Sign up/in as owner A → `/ai` answers → `/knowledge` upload + search → in SQL Editor run `validate.sql` → as owner B confirm A's data is invisible (via the app) → as platform user confirm no member lists.

## 10. Recovery
Staging is disposable: delete and recreate the project, re-run section 3 and 7. Take a backup (`docs/BACKUP-AND-RECOVERY.md`) before testing anything on production.
