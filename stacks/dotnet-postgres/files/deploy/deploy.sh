#!/usr/bin/env bash
# Deploy or update on the server. Run from anywhere in the repo, after `git pull`:
#   deploy/deploy.sh
# Order: check .env → build the image → migrate → replace the server. A failure before the last step leaves the running
# server container in place, so a missing key or a failed migrate does not stop the site. The database is shared,
# though: migrations already applied stay applied (keep them compatible with the previous code: add first, remove in a
# later release), and a new APP_DB_PASSWORD takes effect for the old server's new connections as soon as migrate runs.
set -euo pipefail
cd "$(dirname "$0")/.."

fail() {
  echo "deploy: $*" >&2
  exit 1
}

[ -f .env ] || fail ".env is missing: cp .env.example .env && chmod 600 .env, then fill it in (docs/stack/deployment.md)."

# One key from .env, without printing it and without running the file as a script.
value() { grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- || true; }

# Database passwords: set, long enough, not the example, hex only (`;` breaks the connection string, `$` Compose).
check_password() {
  local name=$1 min=$2 v
  v=$(value "$name")
  [ -n "$v" ] || fail "$name is not set in .env. Use: openssl rand -hex 32"
  case "$v" in change-me*) fail "$name in .env is still the example value. Use: openssl rand -hex 32" ;; esac
  [ "${#v}" -ge "$min" ] || fail "$name in .env is shorter than $min characters. Use: openssl rand -hex 32"
  case "$v" in *[!0-9a-fA-F]*) fail "$name in .env must be hex only (no quotes, spaces or Windows line endings). Use: openssl rand -hex 32" ;; esac
}
check_password POSTGRES_PASSWORD 32
check_password APP_DB_PASSWORD 32

echo "deploy 1/4: building the image (the running server keeps serving)"
docker compose build

echo "deploy 2/4: starting the database"
docker compose up -d --wait db

echo "deploy 3/4: migrating as the database owner and setting up the server's login"
docker compose run --rm migrate ||
  fail "migrate failed; the running server container was not replaced. Fix the cause shown above and run deploy/deploy.sh again."

# --no-deps on purpose: migrate just succeeded. The server checks the schema itself and refuses a database behind it.
echo "deploy 4/4: replacing the server"
docker compose up -d --no-deps --wait --wait-timeout 180 server ||
  fail "the new server did not become healthy (it checks the database at /health/ready). See: docker compose logs server"

echo "deploy: done, $(git rev-parse --short HEAD 2>/dev/null || echo "this checkout") is serving"
