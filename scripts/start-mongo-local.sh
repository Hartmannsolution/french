#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT_DIR/server/.env"

if [[ ! -f "$ENV_FILE" ]]; then
  ENV_FILE="$ROOT_DIR/server/.env.example"
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Error: could not find server/.env or server/.env.example" >&2
  exit 1
fi

MONGODB_URI_LINE="$(grep -E '^MONGODB_URI=' "$ENV_FILE" | tail -n 1 || true)"
if [[ -z "$MONGODB_URI_LINE" ]]; then
  echo "Error: MONGODB_URI is not defined in $ENV_FILE" >&2
  exit 1
fi

MONGODB_URI="${MONGODB_URI_LINE#MONGODB_URI=}"
MONGODB_URI="${MONGODB_URI%\"}"
MONGODB_URI="${MONGODB_URI#\"}"

if [[ "$MONGODB_URI" != mongodb://* ]]; then
  echo "Error: only mongodb:// URIs are supported by this script" >&2
  exit 1
fi

uri_no_proto="${MONGODB_URI#mongodb://}"
uri_no_auth="${uri_no_proto#*@}"
uri_no_query="${uri_no_auth%%\?*}"
host_port="${uri_no_query%%/*}"
db_name="${uri_no_query#*/}"

if [[ "$db_name" == "$uri_no_query" || -z "$db_name" ]]; then
  db_name="french_srs"
fi

if [[ "$host_port" == *:* ]]; then
  host="${host_port%%:*}"
  host_port_value="${host_port##*:}"
else
  host="$host_port"
  host_port_value="27017"
fi

if [[ -z "$host" ]]; then
  host="127.0.0.1"
fi

if [[ "$host" != "127.0.0.1" && "$host" != "localhost" && "$host" != "0.0.0.0" ]]; then
  echo "Warning: MONGODB_URI host is '$host'. This script will still map local port $host_port_value." >&2
fi

IMAGE_NAME="french-srs-mongo-local"
CONTAINER_NAME="french-srs-mongo"
VOLUME_NAME="french-srs-mongo-data"

if ! command -v docker >/dev/null 2>&1; then
  echo "Error: Docker CLI is not installed or not in PATH." >&2
  echo "Install Docker Desktop for macOS, then re-run this command:" >&2
  echo "  https://www.docker.com/products/docker-desktop/" >&2
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Error: Docker daemon is not running, so MongoDB cannot be started." >&2
  echo "Start the Docker engine, then retry:" >&2
  echo "  1) Open Docker Desktop (macOS): open -a Docker" >&2
  echo "  2) Wait until Docker Desktop shows as running" >&2
  echo "  3) Verify with: docker info" >&2
  echo "  4) Re-run: npm run dev:full" >&2
  exit 1
fi

if docker image inspect "$IMAGE_NAME" >/dev/null 2>&1; then
  echo "Mongo image '$IMAGE_NAME' already exists; skipping rebuild."
else
  echo "Building Mongo image from $ROOT_DIR/Dockerfile ..."
  docker build -t "$IMAGE_NAME" "$ROOT_DIR"
fi

if docker ps --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
  echo "Mongo container '$CONTAINER_NAME' is already running."
  echo "URI: mongodb://127.0.0.1:${host_port_value}/${db_name}"
  exit 0
fi

if docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
  echo "Removing existing stopped container '$CONTAINER_NAME' ..."
  docker rm "$CONTAINER_NAME" >/dev/null
fi

echo "Starting Mongo container '$CONTAINER_NAME' on port ${host_port_value} ..."
docker run -d \
  --name "$CONTAINER_NAME" \
  -p "${host_port_value}:27017" \
  -v "$VOLUME_NAME:/data/db" \
  -e "MONGO_INITDB_DATABASE=${db_name}" \
  "$IMAGE_NAME" >/dev/null

echo "Mongo is running."
echo "URI: mongodb://127.0.0.1:${host_port_value}/${db_name}"
echo "Container: $CONTAINER_NAME"
echo "Volume: $VOLUME_NAME"
