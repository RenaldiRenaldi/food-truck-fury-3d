#!/usr/bin/env bash
set -uo pipefail
# Run only after the sequential diagnostic/soak/KO chain has ended.
THREE_MIRROR=node_modules/three TEST_VIEWPORTS=1024 TEST_OUTPUT=shots/diagnosis2/fresh-desktop node -r ./tests/performance-observer.cjs tests/phone-check.cjs > shots/diagnosis2/fresh-desktop.log 2>&1
status=$?
printf '%s\n' "$status" > shots/diagnosis2/fresh-desktop.exit
if (( status != 0 )); then exit "$status"; fi
THREE_MIRROR=node_modules/three TEST_OUTPUT=shots/diagnosis2/suite node tests/phone-check.cjs > shots/diagnosis2/suite.log 2>&1
status=$?
printf '%s\n' "$status" > shots/diagnosis2/suite.exit
exit "$status"
