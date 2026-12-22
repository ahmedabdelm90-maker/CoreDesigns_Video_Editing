#!/usr/bin/env bash
# Safe restore TEST: restores a backup into a LOCAL, throw-away database and compares row counts. Refuses any non-local target.
#   Local target options: `supabase start` (Docker) → RESTORE_URL='postgresql://postgres:postgres@127.0.0.1:54322/postgres'
#                         or a plain local PostgreSQL that already has the Supabase roles/auth schema (see docs).
set -euo pipefail
D="${1:?usage: RESTORE_URL=... restore-test.sh <backup-dir>}"; : "${RESTORE_URL:?Set RESTORE_URL to a LOCAL database}"
case "$RESTORE_URL" in *127.0.0.1*|*localhost*|*host=/*|*@/*) ;; *) echo "REFUSED: RESTORE_URL is not local. Never restore a test into production or staging."; exit 2;; esac
case "$RESTORE_URL" in *supabase.co*|*pooler.supabase.com*) echo "REFUSED: that is a Supabase host."; exit 2;; esac
P=(psql "$RESTORE_URL" -X -q -v ON_ERROR_STOP=1)
sed -e '/^CREATE SCHEMA public;$/d' -e '/^COMMENT ON SCHEMA public /d' "$D/01-schema-public.sql" | "${P[@]}" -f -     # `public` already exists on the target
# Order matters: auth users first (profiles reference them), then storage metadata, then public data. Triggers are switched off for the load so that
# e.g. the "create a profile for every new auth user" trigger does not insert rows that the dump also contains.
FILES=(); for f in 03-auth-users.sql 04-storage-metadata.sql 02-data-public.sql; do grep -q "none of the requested tables exist" "$D/$f" || FILES+=(-f "$D/$f"); done
"${P[@]}" -c "set session_replication_role = replica" "${FILES[@]}"
psql "$RESTORE_URL" -X -q -A -t -F $'\t' -f "$(dirname "$0")/counts.sql" > "$D/restored-counts.tsv"
if diff <(sort "$D/05-row-counts.tsv") <(sort "$D/restored-counts.tsv") >/dev/null; then echo "RESTORE TEST OK: every table has the same row count"; else echo "RESTORE TEST DIFFERENCES:"; diff <(sort "$D/05-row-counts.tsv") <(sort "$D/restored-counts.tsv") || true; exit 1; fi
