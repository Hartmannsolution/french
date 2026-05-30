#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: ./scripts/import-app-state.sh [--mode restore|merge] <snapshot-json-file>" >&2
  exit 1
fi

MODE="${IMPORT_MODE:-restore}"
INPUT_FILE=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --mode)
      if [[ $# -lt 2 ]]; then
        echo "Error: --mode requires a value" >&2
        exit 1
      fi
      MODE="$2"
      shift 2
      ;;
    -*)
      echo "Error: unknown option: $1" >&2
      exit 1
      ;;
    *)
      INPUT_FILE="$1"
      shift
      ;;
  esac
done

if [[ -z "$INPUT_FILE" ]]; then
  echo "Error: missing snapshot file" >&2
  exit 1
fi

if [[ "$MODE" != "restore" && "$MODE" != "merge" ]]; then
  echo "Error: mode must be restore or merge" >&2
  exit 1
fi

API_BASE="${API_BASE:-http://localhost:3001/api}"

if [[ ! -f "$INPUT_FILE" ]]; then
  echo "Error: snapshot file not found: $INPUT_FILE" >&2
  exit 1
fi

if ! command -v curl >/dev/null 2>&1; then
  echo "Error: curl is required" >&2
  exit 1
fi

curl -fsS -X POST "$API_BASE/import?mode=$MODE" \
  -H 'Content-Type: application/json' \
  --data-binary "@$INPUT_FILE" >/dev/null

echo "Imported app state from: $INPUT_FILE (mode=$MODE)"
