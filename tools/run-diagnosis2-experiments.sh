#!/usr/bin/env bash
set -uo pipefail
THREE_MIRROR=node_modules/three TEST_VIEWPORTS=1024 TEST_OUTPUT=shots/diagnosis2/alone-profile node -r ./tests/performance-observer.cjs tests/phone-check.cjs > shots/diagnosis2/alone-profile.log 2>&1
printf '%s\n' "$?" > shots/diagnosis2/alone-profile.exit
TEST_OUTPUT=shots/diagnosis2/lifecycle node tests/diagnosis2-experiments.cjs > shots/diagnosis2/lifecycle.log 2>&1
printf '%s\n' "$?" > shots/diagnosis2/lifecycle.exit
