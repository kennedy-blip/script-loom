#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
log=$(mktemp)
if ! ./gradlew --console=plain --stacktrace "$@" 2>&1 | tee "$log"; then
  { grep -E '^e: |error:|^> .*failed|^Execution failed|^\* What went wrong|^Caused by:|^FAILURE:|^Could not |^  [^ ]+\.(kt|java)' "$log" || true; } | head -20 | while read -r line; do echo "::error title=Android build::${line:0:480}"; done
  exit 1
fi
