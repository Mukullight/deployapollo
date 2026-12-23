#!/usr/bin/env bash
# Starts every dashboard locally, without Docker. Double-click it, or run ./startapp.sh.
# Close the window (or press Ctrl+C) to stop everything this script started.
#
#   Monitor lab          http://localhost:8500
#   Watcher test bench   http://localhost:8400
#   Security cascade     http://localhost:8600
#   Side-task arena      http://localhost:8800
#   Docs site (mkdocs)   http://localhost:8700
#   Write-ups (static)   http://localhost:8710
#
# No token is needed to view anything. To also send new runs to Kaggle from Monitor lab, Watcher or Security cascade,
# start it as KAGGLE_API_TOKEN=... ./startapp.sh (kept in memory only).
# Anything already running on its port is left alone. Logs: ~/.local/state/deployapollo/logs/
set -uo pipefail
ROOT="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"

# Double-clicked from the file manager: reopen in a terminal so there is a window to watch and close.
if [ ! -t 0 ] && [ -z "${STARTAPP_IN_TERMINAL:-}" ] && command -v gnome-terminal >/dev/null; then
  exec gnome-terminal --title="deployapollo dashboards" -- env STARTAPP_IN_TERMINAL=1 bash "$ROOT/startapp.sh"
fi

LOGS="${XDG_STATE_HOME:-$HOME/.local/state}/deployapollo/logs"
mkdir -p "$LOGS"
cd "$ROOT"

pause_exit() { echo; read -rp "Press Enter to close." _ || true; exit "${1:-1}"; }
for c in node npm python3; do command -v "$c" >/dev/null || { echo "Missing $c."; pause_exit; }; done

port_up() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

[ -n "${KAGGLE_API_TOKEN:-}" ] && export KAGGLE_API_TOKEN

pids=()
cleanup() {
  trap - EXIT INT TERM HUP
  [ ${#pids[@]} -eq 0 ] && return
  echo; echo "Stopping..."
  kill -TERM -- "${pids[@]}" 2>/dev/null
  sleep 2; kill -KILL -- "${pids[@]}" 2>/dev/null
  wait 2>/dev/null
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP

# name | port | command (run from $ROOT)
start() {
  local name=$1 port=$2; shift 2
  if port_up "$port"; then echo "  already running  $name  http://localhost:$port"; return; fi
  local log="$LOGS/$(echo "$name" | tr ' A-Z' '-a-z').log"
  setsid "$@" >"$log" 2>&1 < /dev/null &
  pids+=("$!")
  echo "  starting  $name  (log: $log)"
}

echo "Starting dashboards..."
start "Monitor lab"        8500 bash fine-tuning-projects/monitor-lab/start.sh
start "Watcher test bench" 8400 bash red-teaming-projects/watcher-demo/dashboard/start.sh
start "Security cascade"   8600 bash hierarchical-projects/security-cascade/start.sh
start "Side-task arena"    8800 bash control-setting-projects/side-task-arena/start.sh
start "Docs site"          8700 mkdocs serve -a 127.0.0.1:8700 --no-livereload
start "Write-ups"          8710 python3 -m http.server 8710 --bind 127.0.0.1 --directory docs/writeups
unset KAGGLE_API_TOKEN

# setsid gives each its own process group; kill the whole group so the Python and Next servers stop too.
for i in "${!pids[@]}"; do pids[$i]="-${pids[$i]}"; done

echo; echo "Waiting for them to come up (the first start can take a few minutes while it builds)..."
urls=()
for entry in "Monitor lab:8500" "Watcher test bench:8400" "Security cascade:8600" "Side-task arena:8800" "Docs site:8700" "Write-ups:8710"; do
  name=${entry%:*} port=${entry##*:}
  for _ in $(seq 1 300); do port_up "$port" && break; sleep 1; done
  if port_up "$port"; then printf '  up    %-20s http://localhost:%s\n' "$name" "$port"; urls+=("http://localhost:$port")
  else printf '  DOWN  %-20s see %s/\n' "$name" "$LOGS"; fi
done

if command -v xdg-open >/dev/null; then for u in "${urls[@]}"; do xdg-open "$u" >/dev/null 2>&1 & sleep 0.3; done; fi

if [ ${#pids[@]} -eq 0 ]; then echo; echo "Nothing new to start."; pause_exit 0; fi
echo; echo "All set. Close this window or press Ctrl+C to stop what this script started."
wait
