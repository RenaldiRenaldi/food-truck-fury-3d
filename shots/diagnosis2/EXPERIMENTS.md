# Diagnosis 2 — active experiment register

Started from dirty 08e223087920fe2411243ba53274c2f9295faeb6.
No thresholds or suite order changed for the initial reproduction.
No old session resumed. All browser experiments run sequentially.

## Fresh exact harness reproduction

Command: `THREE_MIRROR=node_modules/three TEST_VIEWPORTS=1024
TEST_OUTPUT=shots/diagnosis2/alone node tests/phone-check.cjs`.
Exit 1, ten taps / ten starts, dispatch 1488ms, acknowledgment 3008ms,
delivered span 2924ms, recovery 381.4ms. This reproduces failure without
390/844 predecessors. Therefore earlier viewport work is not necessary.
This contradicts a purely transient-host explanation and a purely order
explanation. It does not distinguish game runtime from browser lifecycle.

## Lightweight lifecycle control (instrumented attribution, not acceptance)

`TEST_OUTPUT=shots/diagnosis2/lifecycle node tests/diagnosis2-experiments.cjs`.
Fresh browser per condition; 1024x576 DPR1, software ANGLE, local Three mirror.

| Condition | Four burst spans ms |
|---|---|
| One boot, enable touch | 1480.3, 1490.4, 1493.2, 1470.7 |
| Boot, enable touch, reload | 1394.0, 1493.5, 1480.8, 1440.6 |
| Two screenshots + spam, enable touch, reload | 1473.8, 1492.7, 1407.9, 1495.3 |

All twelve pass. The desktop-only reload alone does not explain the failure.
The lightweight screenshots do not reproduce the full harness history.

## In progress

- Full same-harness desktop attribution run with bounded counters.
- Sixteen minutes in one public game document, real inputs/rematches,
  per-minute simulation/render intervals, JS heap, DOM/listeners and RSS.
- Dedicated KO/winner and timer phases, real keyboard input at all sizes.

The previous `ko-final` receipt is a real TIME failure, rival HP27.8. Serial
awaited touch delivery spaced attacks 6.9–8.6 seconds apart. The dedicated
KO check uses real browser keyboard inputs; touch and CPU are verified by
the full phone-check suite. No game-state writes or clock changes.
