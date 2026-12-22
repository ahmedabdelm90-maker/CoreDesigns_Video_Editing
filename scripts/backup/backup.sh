#!/usr/bin/env bash
# NASAQ — backup of a Supabase project, run ON YOUR OWN COMPUTER. Read-only against the database.
#   export DB_URL='postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres'   # type it in YOUR terminal; never paste it in any chat
#   ./scripts/backup/backup.sh [output-dir]
# Needs: pg_dump + psql (PostgreSQL client 15+). Supabase CLI is optional (roles, storage files).
set -euo pipefail
: "${DB_URL:?Set DB_URL in your own shell first (see docs/BACKUP-AND-RECOVERY.md). Never paste it in a chat.}"
OUT="${1:-nasaq-backup-$(date -u +%Y%m%dT%H%M%SZ)}"
umask 077; mkdir -p "$OUT"
echo "→ writing to $OUT"
psql "$DB_URL" -X -q -A -t -c "select 'connected to '||current_database()||' as '||current_user" >/dev/null   # fail fast if the URL is wrong

pg_dump "$DB_URL" --schema-only --no-owner --schema=public                         -f "$OUT/01-schema-public.sql"
pg_dump "$DB_URL" --data-only   --no-owner --schema=public                         -f "$OUT/02-data-public.sql"
dump_existing() {   # dump_existing <outfile> <schema.table>...   (only tables that exist; pg_dump fails on a missing -t)
  local f="$1"; shift; local args=()
  for t in "$@"; do [ "$(psql "$DB_URL" -X -q -A -t -c "select to_regclass('$t') is not null")" = "t" ] && args+=(-t "$t"); done
  [ ${#args[@]} -gt 0 ] || { printf -- "-- none of the requested tables exist\n-- PostgreSQL database dump complete\n" > "$f"; return; }
  pg_dump "$DB_URL" --data-only --no-owner "${args[@]}" -f "$f"
}
dump_existing "$OUT/03-auth-users.sql" auth.users auth.identities               # password hashes included: protect this file
dump_existing "$OUT/04-storage-metadata.sql" storage.buckets storage.objects    # metadata only, NOT the file bytes
psql "$DB_URL" -X -q -A -t -F $'\t' -f "$(dirname "$0")/counts.sql" > "$OUT/05-row-counts.tsv"
psql "$DB_URL" -X -q -A -F $'\t' -t -c "select extname, extversion from pg_extension order by 1" > "$OUT/06-extensions.tsv"
psql "$DB_URL" -X -q -A -F $'\t' -t -c "select schemaname, tablename, policyname, cmd from pg_policies order by 1,2,3" > "$OUT/07-policies.tsv"

if command -v supabase >/dev/null 2>&1; then
  supabase db dump --db-url "$DB_URL" --role-only -f "$OUT/08-roles.sql" || echo "(roles dump skipped)"
  supabase secrets list --db-url "$DB_URL" > "$OUT/09-secret-NAMES-only.txt" 2>/dev/null || echo "(secret names: list them in Dashboard → Edge Functions → Secrets)"
else
  echo "(supabase CLI not installed: roles + storage file bytes + secret names are NOT included — see docs/BACKUP-AND-RECOVERY.md)"
fi
( cd "$OUT" && sha256sum ./* > MANIFEST.sha256 )
echo "✓ done. Next: ./scripts/backup/verify.sh $OUT"
