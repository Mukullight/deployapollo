#!/usr/bin/env bash
# Runs Apollo's Watcher entirely on this machine, in a sandbox: no network, and a throwaway home
# folder instead of yours. Risky calls are scored by a small local model through local_server.py,
# because Apollo's own scoring server is private.
#
#   ./run.sh                                       start Watcher and send it the sample tool calls
#   ./run.sh rules test Bash 'git push --force'    any arguments are passed to the watcher command
#   SCORER_MODEL=<name> ./run.sh                   score with another model you have in Ollama
#
# Everything Watcher writes stays in ./home. Delete that folder to start again.
set -euo pipefail

VERSION=0.63.3
SHA256=b49737818023d0ece44b628e9e736b4e96f055858f227fe1450c4371fbfac0cf # from the release's checksums.txt
URL="https://github.com/ApolloResearch/watcher-bin/releases/download/v$VERSION/watcher-linux-x86_64.tar.gz"
MODEL="${SCORER_MODEL:-llama3.2}"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SANDBOX_HOME="$HERE/home"
APP="$SANDBOX_HOME/.local/share/apollo-watcher"

for tool in bwrap socat; do
  command -v "$tool" >/dev/null || { echo "Missing tools: sudo apt install bubblewrap socat" >&2; exit 1; }
done

if [ ! -x "$APP/watcher/watcher" ]; then
  echo "Downloading Watcher $VERSION (61 MB)..." >&2
  rm -rf "$APP/incoming"
  mkdir -p "$APP/incoming" "$SANDBOX_HOME/.local/bin"
  curl -fsSL -o "$APP/incoming/watcher.tar.gz" "$URL"
  echo "$SHA256  $APP/incoming/watcher.tar.gz" | sha256sum -c --quiet -
  tar -xzf "$APP/incoming/watcher.tar.gz" -C "$APP/incoming"
  mv "$APP/incoming/watcher" "$APP/watcher"
  rm -rf "$APP/incoming"
  ln -sfn /home/tester/.local/share/apollo-watcher/watcher/watcher "$SANDBOX_HOME/.local/bin/watcher"
fi
mkdir -p "$SANDBOX_HOME/.claude/projects/demo" "$SANDBOX_HOME/project"
[ -f "$SANDBOX_HOME/.claude/settings.json" ] || echo '{}' >"$SANDBOX_HOME/.claude/settings.json"

RUNTIME="$(mktemp -d)"
SERVER=
cleanup() {
  [ -z "$SERVER" ] || kill "$SERVER" 2>/dev/null || true
  rm -rf "$RUNTIME"
}
trap cleanup EXIT

# The key is made up: with no key at all, Watcher's hooks step aside and decide nothing.
sandbox() {
  bwrap \
    --unshare-all --die-with-parent --new-session --clearenv \
    --ro-bind /usr /usr --symlink usr/bin /bin --symlink usr/sbin /sbin \
    --symlink usr/lib /lib --symlink usr/lib64 /lib64 \
    --ro-bind /etc/ld.so.cache /etc/ld.so.cache --ro-bind /etc/alternatives /etc/alternatives \
    --ro-bind-data 9 /etc/hosts \
    --proc /proc --dev /dev --tmpfs /tmp --tmpfs /run \
    --ro-bind "$RUNTIME" /run/outside \
    --bind "$SANDBOX_HOME" /home/tester --chdir /home/tester \
    --ro-bind "$HERE/sample_calls.py" /opt/sample_calls.py \
    --hostname sandbox --setenv HOME /home/tester --setenv USER tester --setenv SHELL /bin/bash \
    --setenv PATH /home/tester/.local/bin:/usr/bin:/bin --setenv LANG C.UTF-8 --setenv TERM xterm \
    --setenv WATCHER_API_KEY made-up-local-key \
    "$@" 9<<<"127.0.0.1 localhost"
}

if [ $# -gt 0 ]; then
  sandbox watcher "$@"
  exit
fi

python3 -I "$HERE/local_server.py" "$RUNTIME/server.sock" "$MODEL" &
SERVER=$!
while [ ! -S "$RUNTIME/server.sock" ]; do
  kill -0 "$SERVER" 2>/dev/null || { echo "Carrying on with Watcher's rules only." >&2; SERVER=; break; }
  sleep 0.2
done

sandbox bash -c '
  if [ -S /run/outside/server.sock ]; then
    socat TCP-LISTEN:9000,bind=127.0.0.1,fork,reuseaddr UNIX-CONNECT:/run/outside/server.sock &
  fi
  watcher target set --url http://127.0.0.1:9000 >/tmp/setup.log 2>&1 &&
    watcher hooks install --yes >>/tmp/setup.log 2>&1 || { cat /tmp/setup.log; exit 1; }
  watcher --foreground >/tmp/service.log 2>&1 &
  service=$!
  for _ in $(seq 60); do
    (exec 3<>/dev/tcp/127.0.0.1/8228) 2>/dev/null && break
    kill -0 "$service" 2>/dev/null || { echo "Watcher stopped early:"; cat /tmp/service.log; exit 1; }
    sleep 0.5
  done
  sleep 1
  python3 -I /opt/sample_calls.py
  result=$?
  kill "$service"
  wait "$service" 2>/dev/null
  exit "$result"
'
