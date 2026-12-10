#!/usr/bin/env bash
set -uo pipefail
TEST_OUTPUT=shots/desktop-burst/ko-final TEST_VIEWPORTS=390 node tests/deep-fix-play.cjs > shots/desktop-burst/ko-final.log 2>&1
ko_status=$?
printf '%s\n' "$ko_status" > shots/desktop-burst/ko-final.exit
THREE_MIRROR=node_modules/three TEST_OUTPUT=shots/desktop-burst/suite node tests/phone-check.cjs > shots/desktop-burst/suite.log 2>&1
suite_status=$?
printf '%s\n' "$suite_status" > shots/desktop-burst/suite.exit
exit "$((ko_status || suite_status))"
