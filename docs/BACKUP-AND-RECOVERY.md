# NASAQ — Backup, verification and safe restore test

Everything below runs **on your own computer**. Nothing here needs you to send me a password, token, key or connection string — type them only in your terminal. The Free plan has no downloadable automatic backups [verify in Dashboard → Database → Backups], so these manual backups are your safety net.

## What is — and is not — in a database dump
| Data | Where it lives | Captured by `backup.sh`? |
|---|---|---|
| Our tables + RLS policies + functions (`public`) | Postgres | ✅ `01-schema-public.sql`, `02-data-public.sql` |
| Users (e-mail, **password hashes**), identities | `auth.users`, `auth.identities` | ✅ `03-auth-users.sql` (treat as secret) |
| Sessions / refresh tokens | `auth.*` | ❌ on purpose — users simply sign in again |
| Auth settings (providers, redirect URLs, e-mail templates, SMTP) | Dashboard config, not SQL | ❌ → **screenshot** Authentication → *URL Configuration*, *Providers*, *Email Templates* |
| Storage **file bytes** (`kb-files`) | object storage | ❌ (only metadata in `04-…`) → download with the CLI (below) or from the Dashboard |
| Edge Function **code** | Git (`supabase/functions`) | ✅ already in GitHub |
| Edge Function **secrets** | write-only | ❌ values cannot be exported → keep your own password-manager copy; names are listed in `docs/SECURITY-PHASE0.md` |
| Custom roles | cluster | ✅ `08-roles.sql` if the Supabase CLI is installed (this project uses only the defaults) |

## 1. Get a connection string (once)
Dashboard → **Connect** → *Session pooler* (works on IPv4; the *direct* host is IPv6-only on the Free plan) → copy → reveal/reset the database password if needed.
In your terminal (macOS/Linux; Windows: use Git-Bash/WSL):
```bash
read -s -p "DB URL: " DB_URL; export DB_URL; echo      # paste it, press Enter; nothing is echoed or stored in history
```

## 2. Take the backup
```bash
git clone https://github.com/ahmedabdelm90-maker/CoreDesigns_Video_Editing && cd CoreDesigns_Video_Editing
git checkout feature/phase0-saas-foundation
./scripts/backup/backup.sh ~/nasaq-backups/$(date +%F)          # needs pg_dump + psql 15+; read-only on the database
```
Storage bytes (needs the Supabase CLI, `supabase login` once; run `supabase storage --help` if flags differ in your version):
```bash
supabase storage cp -r ss:///kb-files ~/nasaq-backups/$(date +%F)/kb-files --experimental --linked
```

## 3. Verify integrity (no database needed)
```bash
./scripts/backup/verify.sh ~/nasaq-backups/$(date +%F)
```
It checks: SHA-256 manifest, every dump ends with the `PostgreSQL database dump complete` marker, and that the number of rows in each dump equals the row count recorded at backup time. Expect `BACKUP OK`. Anything else = take the backup again.
Also keep a second copy off the machine (cloud drive / external disk). A backup that exists in one place is not a backup.

## 4. Safe restore test (never into production or staging)
Use a **local throw-away** Supabase stack (needs Docker + Supabase CLI):
```bash
supabase start                                   # local Postgres at 127.0.0.1:54322
export RESTORE_URL='postgresql://postgres:postgres@127.0.0.1:54322/postgres'
./scripts/backup/restore-test.sh ~/nasaq-backups/$(date +%F)
supabase stop --no-backup                        # throw it away
```
`restore-test.sh` **refuses** any URL that is not local or that contains `supabase.co`; it restores schema → auth users → storage metadata → data, then compares row counts per table with the backup. Expected: `RESTORE TEST OK`.
Restore order matters: `auth.users` before `public.profiles` (foreign key), and triggers are switched off during load so the "create a profile for every new user" trigger does not duplicate rows.

## 5. Real recovery (only if production is damaged — ask first, don't improvise)
1. Create a **new** empty Supabase project (don't overwrite the damaged one until the new one is proven).
2. Apply migrations `0002 → 0007` in order (see `docs/STAGING.md`), or restore `01-schema-public.sql`.
3. Restore `03` → `04` → `02` as in the restore test, upload the Storage files to a bucket with the same name and path (`<user-id>/…`), re-enter the secrets, re-deploy the Edge Functions from Git, re-apply the Auth settings from your screenshots, and set the new URL/anon key in the frontend build.
4. Users sign in with their existing passwords (hashes are restored); old sessions are invalid.

## 6. Verified vs not
- ✅ Scripts exercised on a **real local PostgreSQL 16**: backup → verify → restore into a second database → identical counts; tampered file detected; non-local target refused.
- ⛔ Not run against Supabase itself (no access from this environment), and the Supabase CLI parts (`--role-only`, `storage cp`, `secrets list`) are untested — check each command with `--help` on your version.

## 7. Cadence
Before every migration on production · before any data import · weekly while real data exists. Keep the last 3.
