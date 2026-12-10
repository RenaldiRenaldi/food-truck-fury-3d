# Independent finish review — 2026-12-10

Started from dirty HEAD 08e223087920fe2411243ba53274c2f9295faeb6.
Read REVIEW.md, tested-tree.json, final-play.log and reaction-recovery.json;
reviewed the complete src/main.js and src/market.js diff. Runtime hashes match
tested-tree.json. No additional runtime edits were made by this finisher.

Personally opened final-play/{390,844,1024}-fight.png and
final-play/{390,844,1024}-backdash-guard.png. Each shows a single central
NEON NIGHT MARKET text layer, upright stance and raised fists. Opened
baseline-390-fight-sign.png alongside final-play-{390,844,1024}-fight-sign.png:
the broad blurred glyph contour in the baseline is absent from the final sign.
The portrait crop clips the top border/text, so the full portrait fight frame
is the evidence for its complete sign.

Also read taco-punch-every-frame.jpg and ramen-cross-every-frame.jpg as frame
sequences: extension, body rotation and recovery are visible with the other
fist guarding. This is a still/frame review, not a film watched at speed or an
audio listening assessment. Desktop Chromium / SwiftShader with emulated phone
viewports is not real-device testing.

The old final-play log and results do not establish a completed 1024 CPU run;
only its saved timer measurement is complete. Fresh full-suite and KO evidence
is recorded separately by this finish session.

Original tests/phone-check.cjs SHA-256:
07bc221403de383d444be04c2c25b3d8ae1f65d8b2b0d26fab53e06a09508f7c.
Its source and thresholds remain unchanged from HEAD and tested-tree.json.

## First fresh suite attempt

390 and 844 completed every assertion with errors []. The 1024 public route
passed, but its lab punch burst failed the unchanged <=2000ms delivery gate:
10 taps / 10 starts, dispatched 1464ms, acknowledged 3867ms, delivered span
3703.3ms, recovery 393.8ms. Full log: finish-suite.log; failing receipt:
finish-suite/burst-1024-punch.json. This attempt exited 1, not 3/3 PASS.
A complete independent 1024 rerun (including the public route) follows in
finish-desktop-retry/, without source or threshold changes.
