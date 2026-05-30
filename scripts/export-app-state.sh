#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT_DIR="$ROOT_DIR/backups"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
OUTPUT_FILE="${1:-$OUTPUT_DIR/app-state-$TIMESTAMP.json}"
API_BASE="${API_BASE:-http://localhost:3001/api}"

mkdir -p "$(dirname "$OUTPUT_FILE")"

if ! command -v curl >/dev/null 2>&1; then
  echo "Error: curl is required" >&2
  exit 1
fi

curl -fsS "$API_BASE/export" -o "$OUTPUT_FILE"

echo "Exported app state to: $OUTPUT_FILE"
