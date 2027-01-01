#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ "${1:-}" == "-h" || "${1:-}" == "--help" || $# -gt 2 ]]; then
  echo "Usage: bash scripts/reproduce-payment-memory-pack.sh [out-file] [compare-file-or-url]" >&2
  exit 2
fi
TMPBASE="${TMPDIR:-/tmp}"
TMPBASE="${TMPBASE%/}"
OUT="${1:-$TMPBASE/ligis-payment-memory-pack.json}"
COMPARE="${2:-}"

cd "$ROOT"
pnpm --filter @ligis/procurement build

args=(--out "$OUT")
if [[ -n "$COMPARE" ]]; then
  args+=(--compare "$COMPARE")
fi

cd "$ROOT/web"
node --conditions=react-server --import tsx scripts/reproduce-payment-memory-pack.ts "${args[@]}"
