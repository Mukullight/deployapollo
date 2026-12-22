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
missing=$(grep -E '^(KAGGLE_API_TOKEN|LABKIT_GITHUB_TOKEN)=\s*(#.*)?$' .env | cut -d= -f1 | tr '\n' ' ' || true)
[ -z "$missing" ] || echo "Still to fill in ops/.env: $missing"
