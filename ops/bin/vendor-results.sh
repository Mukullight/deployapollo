#!/usr/bin/env bash
# Copies results/<project>/ (the published runs, the source of truth) into <deploy dir>/published/ so the
# deployment carries them: Vercel only uploads the folder it deploys. published/ is git-ignored.
#   ops/bin/vendor-results.sh security-cascade hierarchical-projects/security-cascade
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
project="${1:?project id}"; dir="${2:?deploy dir}"
rm -rf "$dir/published"
mkdir -p "$dir/published"
if [ -d "results/$project" ]; then
  cp -r "results/$project/." "$dir/published/"
  echo "Vendored $(find "$dir/published" -name '*.json' | wc -l) result files into $dir/published"
else
  echo "No published results for $project yet"
fi
