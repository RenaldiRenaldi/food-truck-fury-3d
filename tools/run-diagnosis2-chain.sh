#!/usr/bin/env bash
set -uo pipefail
# Sequential GPU experiments: no parallel browsers from separate tests.
TEST_OUTPUT=shots/diagnosis2/lifecycle node tests/diagnosis2-experiments.cjs > shots/diagnosis2/lifecycle.log 2>&1
printf '%s\n' "$?" > shots/diagnosis2/lifecycle.exit
TEST_FRESH_DESKTOP_LAB=0 THREE_MIRROR=node_modules/three TEST_VIEWPORTS=1024 TEST_OUTPUT=shots/diagnosis2/alone-profile node -r ./tests/performance-observer.cjs tests/phone-check.cjs > shots/diagnosis2/alone-profile.log 2>&1
printf '%s\n' "$?" > shots/diagnosis2/alone-profile.exit
TEST_OUTPUT=shots/diagnosis2/soak node tests/diagnosis2-soak.cjs > shots/diagnosis2/soak.log 2>&1
printf '%s\n' "$?" > shots/diagnosis2/soak.exit
TEST_OUTPUT=shots/diagnosis2/ko node tests/ko-timer-check.cjs > shots/diagnosis2/ko.log 2>&1
printf '%s\n' "$?" > shots/diagnosis2/ko.exit
