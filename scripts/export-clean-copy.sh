#!/usr/bin/env bash
# Makes a secret-free copy of the TRACKED files at a given commit (default HEAD) — the only thing that ever leaves the canonical repo for an experiment.
#   ./scripts/export-clean-copy.sh [commit] [out.zip]
set -euo pipefail
C="${1:-HEAD}"; OUT="${2:-nasaq-experiment-$(git rev-parse --short "$C").zip}"
git archive --format=zip -o "$OUT" "$C"
T="$(mktemp -d)"; unzip -q "$OUT" -d "$T"
if grep -rIEl 'sk-[A-Za-z0-9_-]{20,}|sbp_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}|sb_secret_|-----BEGIN [A-Z ]*PRIVATE KEY' "$T" >/dev/null; then echo "ABORT: a secret-like string was found in the export"; rm -f "$OUT"; rm -rf "$T"; exit 1; fi
rm -rf "$T"; echo "✓ $OUT ($(unzip -l "$OUT" | tail -1 | awk '{print $2}') files, scanned clean, tracked files only)"
