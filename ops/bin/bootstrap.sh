#!/usr/bin/env bash
# Creates ops/.env from ops/.env.example and fills every generated secret that is still empty.
# Safe to run again: existing values are never changed.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
[ -f .env ] || { cp .env.example .env; chmod 600 .env; echo "Created ops/.env"; }
gen() { python3 -c 'import secrets; print(secrets.token_urlsafe(32))'; }
for key in POSTGRES_PASSWORD LABKIT_S3_ACCESS_KEY LABKIT_S3_SECRET_KEY; do
  if grep -qE "^${key}=$" .env; then
    sed -i "s|^${key}=$|${key}=$(gen)|" .env
    echo "Generated ${key}"
  fi
done
# The deploy key labkit pushes published results with (register its .pub as a write deploy key on the repo),
# and GitHub's host keys pinned from a known_hosts that already trusts github.com.
keydir="$PWD/state/deploy-key"
if [ ! -f "$keydir/id_ed25519" ]; then
  mkdir -p "$keydir" && chmod 700 "$keydir"
  ssh-keygen -q -t ed25519 -N "" -C "labkit-bot@deployapollo" -f "$keydir/id_ed25519"
  echo "Generated deploy key $keydir/id_ed25519.pub"
fi
[ -s "$keydir/known_hosts" ] || ssh-keygen -F github.com -f ~/.ssh/known_hosts | grep -v '^#' > "$keydir/known_hosts" || true
for pair in "LABKIT_GIT_SSH_KEY=$keydir/id_ed25519" "LABKIT_GIT_KNOWN_HOSTS=$keydir/known_hosts"; do
  grep -q "^${pair%%=*}=" .env || echo "$pair" >> .env
done
missing=$(grep -E '^(KAGGLE_API_TOKEN)=\s*(#.*)?$' .env | cut -d= -f1 | tr '\n' ' ' || true)
[ -z "$missing" ] || echo "Still to fill in ops/.env: $missing"
