#!/usr/bin/env bash
# Starts Monitor lab at http://localhost:8500. Ctrl+C stops it.
#
#   ./start.sh                               # view runs, data and results
#   KAGGLE_API_TOKEN=your-token ./start.sh   # also send new runs to Kaggle from the page
#
# The token is optional, stays in memory and only the Python server sees it. The first start installs packages and builds the page;
# the dataset downloads the first time you open the data page.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
[ -n "${KAGGLE_API_TOKEN:-}" ] || echo "No KAGGLE_API_TOKEN: every page works, but new runs cannot be sent to Kaggle."
export WEB_PORT="${WEB_PORT:-8500}" API_PORT="${API_PORT:-8501}" NEXT_TELEMETRY_DISABLED=1
command -v npm >/dev/null || { echo "Install Node.js 20 or newer first." >&2; exit 1; }
command -v python3 >/dev/null || { echo "Install Python 3.11 or newer first." >&2; exit 1; }

if [ ! -x .venv/bin/uvicorn ] || [ requirements.txt -nt .venv/bin/uvicorn ]; then
  echo "Installing the Python packages..."
  python3 -m venv .venv
  .venv/bin/pip install -q -r requirements.txt
  touch .venv/bin/uvicorn
fi
[ -d web/node_modules ] || (cd web && npm ci --no-fund --no-audit)
# The build fixes the API port into the page's routes, so a new port also means a new build.
if [ ! -f web/.next/BUILD_ID ] || [ "$(cat web/.next/api-port 2>/dev/null)" != "$API_PORT" ] \
  || [ -n "$(find web/app web/components web/lib web/hooks web/next.config.ts web/package.json USAGE.md -newer web/.next/BUILD_ID -print -quit)" ]; then
  (cd web && npm run build)
  echo "$API_PORT" > web/.next/api-port
fi

.venv/bin/uvicorn lab.api:app --host 127.0.0.1 --port "$API_PORT" &
api=$!
(cd web && exec env -u KAGGLE_API_TOKEN node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$WEB_PORT") &
web=$!
trap 'kill $api $web 2>/dev/null' EXIT
trap 'exit 130' INT TERM
echo "Open http://localhost:$WEB_PORT"
wait -n # if either part stops, stop the other too
