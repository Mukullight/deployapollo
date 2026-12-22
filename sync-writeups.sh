#!/usr/bin/env bash
# Refreshes docs/writeups/ from the four projects' write-ups. MkDocs copies these HTML files as they are
# (they are not in the nav and are not templated), so they appear at <site>/writeups/... with no effect on the
# portfolio pages. The landing page, docs/writeups/index.html, is kept.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

copy() { # copy <source blog folder> <name under docs/writeups>
  [ -f "$1/index.html" ] || { echo "Missing $1/index.html" >&2; exit 1; }
  rm -rf "docs/writeups/$2"
  mkdir -p "docs/writeups/$2"
  cp -r "$1/." "docs/writeups/$2/"
  echo "$1 -> docs/writeups/$2/"
}

copy fine-tuning-projects/monitor-lab/docs/blog monitor-lab
copy red-teaming-projects/docs/blog watcher-test-bench
copy hierarchical-projects/security-cascade/docs/blog security-cascade
copy control-setting-projects/side-task-arena/docs/blog side-task-arena
