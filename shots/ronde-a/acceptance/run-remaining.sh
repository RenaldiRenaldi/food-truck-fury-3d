#!/bin/bash
set -euo pipefail
TEST_OUTPUT=shots/ronde-a/acceptance/public node tests/ronde-a-public.cjs > shots/ronde-a/acceptance/public.log 2>&1
TEST_OUTPUT=shots/ronde-a/acceptance/rounds node tests/combined-rounds.cjs > shots/ronde-a/acceptance/rounds.log 2>&1
TEST_OUTPUT=shots/ronde-a/acceptance/loading node tests/loading-gate-check.cjs > shots/ronde-a/acceptance/loading.log 2>&1
