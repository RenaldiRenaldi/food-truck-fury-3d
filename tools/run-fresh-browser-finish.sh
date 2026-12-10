#!/usr/bin/env bash
# Persistent sequential acceptance; no GPU suites run concurrently.
set -uo pipefail
cd /home/hatch/workspace/opengame/food-truck-fury-3d
out=shots/fresh-browser-finish
THREE_MIRROR=node_modules/three TEST_OUTPUT="$out/suite" node tests/phone-check.cjs > "$out/suite.log" 2>&1
status=$?
printf '%s\n' "$status" > "$out/suite.exit"
if (( status != 0 )); then exit "$status"; fi
TEST_OUTPUT="$out/ko" node tests/ko-timer-check.cjs > "$out/ko.log" 2>&1
status=$?
printf '%s\n' "$status" > "$out/ko.exit"
exit "$status"
