# Loading gate evidence — 2026-12-10

Scope: loading gate only, based on committed HEAD c94ac34118eaf544551977886a07dd5f2d875935.

Before editing, a browser test held every model request and clicked VS CPU.
Observed: loaded=false, select visible, zero cards, both mode buttons enabled.
After releasing model requests: loaded=true, six cards constructed, select hidden,
title visible. This reproduced both the empty roster and the forced return to title.
The baseline run reported zero browser errors.

After the VM restart, `node tests/loading-gate-check.cjs` ran fresh at all three
viewports. See reproduction-results.json. It held all model requests, clicked the
disabled VS CPU button through real pointer input, and confirmed select stayed hidden.
At 390x844 it additionally removed the native disabled flag and clicked to exercise
the defensive select path. That screen showed LOADING FIGHTERS… 0/6; after release,
the same screen held six cards without returning to title. Progress was observed
at every value from 0/6 to 6/6. All three cases recorded errors: [].

Personally opened and reviewed the fresh screenshots at their rendered size:

- 390-loading.png, 844-loading.png, 1024-loading.png: visible progress text and
  visibly subdued mode buttons, with the title and instructions fitting.
- 390-select-loading.png: visible loading placeholder inside the roster grid.
- 390-select-ready.png, 844-select-ready.png, 1024-select-ready.png: all six
  portraits, names and cards are visible, with the select heading and back button.

These are Chromium/SwiftShader viewport and input checks, not a physical-phone
test. The code does not reduce download size or make network transfers faster.
No independent reviewer was used; the implementation diff was reviewed separately.
The full browser suite receipt is recorded separately after it finishes fresh.
