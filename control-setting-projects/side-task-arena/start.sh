#!/usr/bin/env bash
# Starts Side-task arena at http://localhost:8800. Ctrl+C stops it.
#
#   ./start.sh                                   # reads the runs labkit published to ../../results/side-task-arena
#   RESULTS_DIR=/path/to/runs ./start.sh         # or any folder laid out the same way (index.json, runs/<id>.json)
#
# Runs are made on Kaggle by the platform (labkit launch side-task-arena), not from here. The first start installs
# packages and builds the pages; the first page that shows an inserted action downloads the pinned public dataset.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
export WEB_PORT="${WEB_PORT:-8800}" API_PORT="${API_PORT:-8801}" NEXT_TELEMETRY_DISABLED=1
command -v npm >/dev/null || { echo "Install Node.js 20 or newer first." >&2; exit 1; }
command -v python3 >/dev/null || { echo "Install Python 3.11 or newer first." >&2; exit 1; }

if [ ! -x .venv/bin/uvicorn ] || [ requirements.txt -nt .venv/bin/uvicorn ]; then
  echo "Installing the Python packages..."
  [ -x .venv/bin/python ] || python3 -m venv .venv
  if command -v uv >/dev/null; then uv pip install -q --python .venv/bin/python -r requirements.txt
  else .venv/bin/python -m pip install -q -r requirements.txt; fi
  touch .venv/bin/uvicorn
fi
[ -d web/node_modules ] || (cd web && npm ci --no-fund --no-audit)
# The build fixes the API port into the page's routes and USAGE.md into the help panel, so either change means a new build.
if [ ! -f web/.next/BUILD_ID ] || [ "$(cat web/.next/api-port 2>/dev/null)" != "$API_PORT" ] \
  || [ -n "$(find web/app web/components web/lib web/hooks web/next.config.ts web/package.json USAGE.md -newer web/.next/BUILD_ID -print -quit)" ]; then
  (cd web && npm run build)
  echo "$API_PORT" > web/.next/api-port
fi

.venv/bin/uvicorn arena.api:app --host 127.0.0.1 --port "$API_PORT" &
api=$!
(cd web && exec node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$WEB_PORT") &
web=$!
trap 'kill $api $web 2>/dev/null' EXIT
trap 'exit 130' INT TERM
echo "Open http://localhost:$WEB_PORT"
wait -n # if either part stops, stop the other too
