#!/usr/bin/env bash
# Starts the dashboard at http://localhost:8400. Ctrl+C stops it.
#
#   ./start.sh                               # view saved runs and the dataset
#   KAGGLE_API_TOKEN=your-token ./start.sh   # also send new runs to Kaggle from the page
#
# The token is optional and only kept in memory. The first start installs packages, builds the page and downloads the dataset.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
[ -n "${KAGGLE_API_TOKEN:-}" ] || echo "No KAGGLE_API_TOKEN: every page works, but new runs cannot be sent to Kaggle."
export WEB_PORT="${WEB_PORT:-8400}" API_PORT="${API_PORT:-8401}" NEXT_TELEMETRY_DISABLED=1
command -v npm >/dev/null || { echo "Install Node.js 20 or newer first." >&2; exit 1; }

if [ ! -x .venv/bin/kaggle ]; then
  echo "Installing Kaggle's command-line tool..."
  python3 -m venv .venv
  .venv/bin/pip install -q kaggle six # the kaggle package needs six but doesn't install it
fi
[ -d web/node_modules ] || (cd web && npm ci --no-fund --no-audit)
# The build fixes the API port into the page's routes, so a new port also means a new build.
if [ ! -f web/.next/BUILD_ID ] || [ "$(cat web/.next/api-port 2>/dev/null || echo 8401)" != "$API_PORT" ] \
  || [ -n "$(find web/app web/components web/lib web/next.config.ts web/package.json USAGE.md -newer web/.next/BUILD_ID -print -quit)" ]; then
  (cd web && npm run build)
  echo "$API_PORT" > web/.next/api-port
fi

python3 dashboard.py &
api=$!
(cd web && exec env -u KAGGLE_API_TOKEN node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$WEB_PORT") &
web=$!
trap 'kill $api $web 2>/dev/null' EXIT
trap 'exit 130' INT TERM
echo "Open http://localhost:$WEB_PORT"
wait -n # if either part stops, stop the other too
