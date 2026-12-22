#!/usr/bin/env bash
# Verifies a backup folder made by backup.sh WITHOUT touching any database: checksums, complete dumps, and that every COPY block matches the recorded row counts.
set -euo pipefail
D="${1:?usage: verify.sh <backup-dir>}"; fail=0
( cd "$D" && sha256sum -c MANIFEST.sha256 --quiet ) && echo "✓ checksums match" || { echo "✗ checksum mismatch"; fail=1; }
for f in 01-schema-public.sql 02-data-public.sql 03-auth-users.sql 04-storage-metadata.sql; do
  [ -s "$D/$f" ] || { echo "✗ $f missing/empty"; fail=1; continue; }
  tail -n 5 "$D/$f" | grep -q "PostgreSQL database dump complete" && echo "✓ $f complete" || { echo "✗ $f truncated (no end marker)"; fail=1; }
done
# rows per table in the dump (COPY blocks) vs the live counts recorded at backup time
count_copy() { awk -v tbl="$2" '$0 ~ "^COPY "tbl" " {inb=1; n=0; next} inb && $0=="\\." {print n; exit} inb {n++}' "$1"; }
while IFS=$'\t' read -r tbl n; do
  [ "$tbl" = "table_name" ] && continue
  case "$tbl" in public.*) f=02-data-public.sql;; auth.*) f=03-auth-users.sql;; *) f=04-storage-metadata.sql;; esac
  got=$(count_copy "$D/$f" "$tbl" || true); got=${got:-0}
  if [ "$got" = "$n" ]; then echo "✓ $tbl: $n rows"; else echo "✗ $tbl: recorded $n, dump has $got"; fail=1; fi
done < "$D/05-row-counts.tsv"
[ "$fail" = 0 ] && echo "BACKUP OK" || { echo "BACKUP HAS PROBLEMS"; exit 1; }
