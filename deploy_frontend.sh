#!/usr/bin/env bash
# deploy_frontend.sh
#
# Build the frontend locally and deploy only dist/ to a DigitalOcean droplet.
#
# Usage:
#   ./deploy_frontend.sh <user@droplet> [remote_dist_dir]
#
# Example:
#   ./deploy_frontend.sh root@203.0.113.10 /srv/french/dist
#
# Defaults:
#   remote_dist_dir: /srv/french/dist
#
# Requirements on local machine:
#   - npm
#   - rsync
#   - ssh access to droplet
#
# -----------------------------------------------------------------------------
# DROPLET ACTIONS (run over SSH) - REFERENCE ONLY
# -----------------------------------------------------------------------------
# 1) Confirm deployed files:
#      ssh <user@droplet> "ls -lah /srv/french/dist"
#
# 2) If Caddy serves this folder directly (root points to /srv/french/dist),
#    no restart is usually needed for static file updates.
#
# 3) If you changed Caddy config, reload Caddy:
#      ssh <user@droplet> "sudo systemctl reload caddy"
#
# 4) If Caddy runs in Docker Compose, reload/restart that service:
#      ssh <user@droplet> "cd /path/to/deployment && docker compose restart caddy"
#    or, if caddy binary exists in container and config changed:
#      ssh <user@droplet> "cd /path/to/deployment && docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile"
#
# 5) Quick production smoke test:
#      ssh <user@droplet> "curl -I https://<your-domain>"
#
# -----------------------------------------------------------------------------

# Safety flags:
# -e: exit on first failing command
# -u: treat unset variables as errors
# -o pipefail: fail if any command in a pipeline fails
set -euo pipefail

# First positional argument: SSH target in the form user@host.
# `${1:-}` means "use empty string if not provided".
REMOTE=${1:-}
# Second positional argument: destination folder on droplet.
# Defaults to /srv/french/dist when omitted.
REMOTE_DIST_DIR=${2:-/srv/french/dist}

# Validate required argument so the script does not run against an empty host.
if [[ -z "$REMOTE" ]]; then
  echo "Usage: ./deploy_frontend.sh <user@droplet> [remote_dist_dir]"
  exit 1
fi

# Ensure rsync exists locally before we start building/deploying.
# `command -v` checks if the executable is on PATH.
# Output is suppressed because we only care about success/failure.
if ! command -v rsync >/dev/null 2>&1; then
  echo "Error: rsync is not installed locally."
  exit 1
fi

# Build the frontend into dist/ using the project build script.
echo "==> Building frontend"
npm run build

# Sanity check: abort if build did not produce dist/.
if [[ ! -d dist ]]; then
  echo "Error: dist/ does not exist after build."
  exit 1
fi

# Create destination directory on remote host if it does not exist.
# `mkdir -p` is idempotent (safe to run repeatedly).
echo "==> Ensuring remote directory exists: ${REMOTE_DIST_DIR}"
ssh "$REMOTE" "mkdir -p '$REMOTE_DIST_DIR'"

# Sync local dist/ to remote directory:
# -a: archive mode (preserve timestamps/perms, recursive)
# -z: compress during transfer
# --delete: remove remote files no longer present locally
# Trailing slashes matter: dist/ copies contents, not the folder itself.
echo "==> Syncing dist/ to ${REMOTE}:${REMOTE_DIST_DIR}"
rsync -az --delete dist/ "$REMOTE:$REMOTE_DIST_DIR/"

# Final status output plus optional smoke-test command.
echo "==> Done. Frontend assets deployed."
echo "==> Optional: run smoke test"
echo "    ssh $REMOTE \"curl -I https://<your-domain>\""
