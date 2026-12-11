# Finish 3 focused repair and review

Base HEAD: 310b2b555d299b8323c83683bb51078058de9a94 plus supplied dirty tree.
The previous agent session was not resumed. The fresh suite and held-request
loading checkpoint were read, not rerun.

## HUD repair

`renderStaticPortrait` cloned a skinned scene and measured stale skin bounds.
A Node reproduction on the actual Taco GLB measured only y=0.782–1.059m
before refreshing the skeleton and mesh bounds, versus -0.00047–1.80368m
afterward. Treating that torso region as the full body magnified clothing.
The portrait clone now updates world/bone matrices and skin bounding boxes
before fitting, preserves its scale, recenters, and frames head/shoulders.
The same generated images serve selection cards and HUD circles. No combat
simulation, controls, damage, animation, clock or loading scheduling changed.
Sashimi's model has a closed visor; its portrait shows the helmet, not exposed skin.

Removed the obsolete portrait-media rule hiding `.fighter-name span:last-child`.
The P1 span is the only text child and must remain visible. The adjacent P2
name and both portrait circles are checked by the focused harness as well.

## Why the prior KO checks did not finish

The retained prior logs show missed short punch-animation observations and
12-second observation timeouts, although the input/start/impact/complete event
sequence exists. The supplied final harness attempts an unblocked punch
reaction before approaching: initial spacing is 2.10m, punch range <1.45m,
local P2 does not approach. That reaction precondition cannot happen there.
It also uses spacing <=1.05m to throw despite a 1.08m collision separation,
so its eventual movement branch never reaches the attack branch. Repeated
180ms CDP steps cannot fix that geometric mismatch.
These are exact harness defects; there is no evidence of a game-engine deadlock.
The external agent's “generation deadlocked” condition cannot be diagnosed
from this repository and is not claimed to have been a game error.

The replacement focused harness uses real public-menu clicks and real keyboard
movement/throws in local 2P. It approaches below 1.09m (valid throw range
<1.10m), waits for impact and recovery, and observes the finish phase before
result. It never sets HP, timer, position or game state. Timer measurement is
in a separate round with no combat/screenshots during the ten-second interval.
The first finish-3 attempt used an unreachable 1.02m approach gate; that failed
with timeout. After correcting the gate, natural KO was reached and visibly
captured, but the DOM opacity assertion sampled fade-in before capture.
`ko-finish3-opacity-failure.log` preserves that failure; the harness now waits
for opacity >0.9 before measurement and capture. No threshold was loosened.

## Scope

Chromium/SwiftShader and emulated viewport/touch capability. No physical-phone,
human listening or animation-at-speed acceptance. Gaps 3/4/5/6 remain partial.
No OpenGame deployment/submission. All six Tier 1 fallback models retained.

Prior-session `ko/390-attack.png` and `390-guard.png` were also opened. They
predate the HUD fixes and retain the old bad portrait/name layout. They are
historical evidence only, not current HUD proof; the focused run's `*-select`
and `*-fight` frames are the current HUD proof. The attack still alone does
not establish full punch extension or close gap 4.

The 390 focused phase passed completely. The next 844 phase timed out in
Playwright `page.screenshot` after font readiness, before combat. Failure is
preserved in `ko-finish3-screenshot-timeout.log`. Capture now uses direct CDP
`Page.captureScreenshot` (the prior harness's capture mechanism). `TEST_WIDTHS`
allows only the incomplete 844/1024 focused phases to continue; results retain
the completed 390 receipt. This is not a rerun of the gameplay suite.

Personal image review: opened all six current `ko/{390,844,1024}-{select,fight}.png`
frames at full image size. All selection cards show heads and upper bodies;
Taco/Ramen HUD circles contain heads and both player names remain visible.
At 390 the P2 ownership text wraps to a second line; P1 fits and is visible.
At 844/1024 both names remain legible above the bars. Sashimi's closed visor
is model content, explicitly retained. Earlier 390 attempt with clothing crops
was rejected before the bone/bounds refresh and is not counted as proof.

1024's first focused pass reached finish but the 3s opacity observation timed
out. `ko-finish3-desktop-opacity-timeout.log` preserves it. Only that viewport
is retried with a 15s observation timeout and explicit DOM diagnostics on
failure; the opacity >0.9 criterion and game logic are unchanged. 390 and 844
complete receipts are retained. No incomplete phase is labelled PASS.

Desktop retry reached KO with full-opacity DOM measurement, but its screenshot
arrived after transition and showed YOU WIN. That file was rejected as giant-KO
visual proof despite the passing DOM assertion. The next desktop capture uses
a test-only debugger pause after observing the fully opaque KO, captures via
CDP, then resumes. This freezes observation only; timer measurement is in the
separate round before this hook can fire. No game state is written.

Final desktop scope: the debugger attempt did NOT establish visual proof.
Diagnostics show result phase, empty status element, opacity 0 when the
observation executed. The hook was removed from the retained harness. The
184.32px/full-opacity DOM receipt and natural KO/YOU WIN/timer pass remain,
but desktop giant-KO pixel acceptance is INCOMPLETE. Its late screenshot was
renamed `1024-ko-late-result.png`; it must never be cited as giant KO proof.
390/844 giant KO and result screenshots were personally reviewed and pass.
