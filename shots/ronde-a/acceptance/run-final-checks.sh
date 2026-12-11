#!/bin/bash
set -euo pipefail
node tests/ronde-a-intro.cjs > shots/ronde-a/acceptance/intro-final.log 2>&1
node tests/ronde-a-contact.cjs > shots/ronde-a/acceptance/contact.log 2>&1
TEST_OUTPUT=shots/ronde-a/acceptance/rounds node tests/combined-rounds.cjs > shots/ronde-a/acceptance/rounds.log 2>&1
TEST_OUTPUT=shots/ronde-a/acceptance/loading node tests/loading-gate-check.cjs > shots/ronde-a/acceptance/loading.log 2>&1
