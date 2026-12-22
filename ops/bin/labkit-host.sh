#!/usr/bin/env bash
# Runs the labkit CLI on the host against the Docker Compose control plane (ports bound to 127.0.0.1).
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
set -a; source "$root/ops/.env"; set +a
export LABKIT_DATABASE_URL="postgresql+psycopg://labkit:${POSTGRES_PASSWORD}@127.0.0.1:${LABKIT_PG_PORT:-5433}/labkit"
export LABKIT_STORE_URL="s3://labkit-runs" LABKIT_S3_ENDPOINT="http://127.0.0.1:8333"
export MLFLOW_TRACKING_URI="http://127.0.0.1:5000"
export MLFLOW_DISABLE_AGENT_HINT=1
exec "$root/.venv/bin/labkit" "$@"
