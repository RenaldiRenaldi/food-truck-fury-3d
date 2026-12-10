#!/usr/bin/env bash
# Sequential GPU work. All receipts survive restart; an absent exit file is incomplete.
set -uo pipefail
TEST_OUTPUT=shots/diagnosis2/soak node tests/diagnosis2-soak.cjs > shots/diagnosis2/soak.log 2>&1
status=$?
printf '%s\n' "$status" > shots/diagnosis2/soak.exit
if (( status != 0 )); then exit "$status"; fi
TEST_OUTPUT=shots/diagnosis2/ko node tests/ko-timer-check.cjs > shots/diagnosis2/ko.log 2>&1
status=$?
printf '%s\n' "$status" > shots/diagnosis2/ko.exit
if (( status != 0 )); then exit "$status"; fi
THREE_MIRROR=node_modules/three TEST_OUTPUT=shots/diagnosis2/suite node tests/phone-check.cjs > shots/diagnosis2/suite.log 2>&1 &
suite_pid=$!
mkdir -p shots/diagnosis2/suite
node tests/process-monitor.cjs shots/diagnosis2/suite/processes.json "$suite_pid" &
wait "$suite_pid"
status=$?
printf '%s\n' "$status" > shots/diagnosis2/suite.exit
exit "$status"
