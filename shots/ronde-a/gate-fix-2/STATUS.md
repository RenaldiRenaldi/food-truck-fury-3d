# Ronde A gate-fix round 2 — acceptance

Baseline: `3ec2d94`. Resumed three uncommitted runtime edits after VM restart, preserved and reviewed them; no additional runtime edits needed in the continuation.

Fixed: per-foot contact shadows replace detached directional fighter silhouettes; grounded transition ankles flatten; held block starts immediately and shows a continuous shield/BLOCK indicator; contact sparks grow and last 0.65s; synergy HUD grows and shows percentages; smaller/refitted wok, ladle, skewer and cleavers, with fixed palm sockets and final-pose wrist clearance for face/body/floor. Next round explicitly hides the old result panel.

Verification:
- Source-matched rig audit PASS: six chefs × 310 samples = 1,860 poses, 13 clips including attacks, block, victory and defeat. Full tool vertices outside independent head envelope and above floor; minimum floor clearance 0.018853m, minimum normalized head distance 1.11354. Fixed socket transforms retained. Floating and detached negative controls rejected. Earlier rejected fit log retained.
- Personally opened desktop public-fight roster idle/block/contact/walk/KO/wide-result screenshots, all six saved transition samples, plus fresh desktop CPU-fight screenshot. Opened fresh 390×844 and 844×390 idle/block/contact/KO/next-round/wide-result images. Hash manifest: personal-review.json.
- Public live checks PASS all three widths: saved desktop live/results.json and fresh live-final/results.json. Zero browser errors; six real-key throws to natural KO per width; next-round HUD and opposite-edge TIME framing exercised. Ramen defeat and readable held ladle separately reviewed in ladle/. No health/clock writes.
- Original suite PASS 3/3 in one uninterrupted run: suite/phone-results.json and suite.log, exit 0. Zero errors, thresholds arrival 2000ms/recovery 1000ms unchanged. All six ten-tap bursts start 10/10 attacks; arrival spans 1192.7–1500.6ms, recovery 388.1–496.4ms. First interrupted suite is NOT acceptance (suite-interrupted.log).
- JS syntax and git diff whitespace checks pass.

Limits: Chromium 1169/SwiftShader viewport emulation, not physical-phone proof. Motion read from frame samples, not watched at speed. Audio not listened to. Scope is gate-fix round 2 only.

Publication: runtime/evidence commit + push and full Pages byte verification pending. No OpenGame deployment/submission. No Ronde B/C, 2D repo or shots/video-analysis-20261211/ changes. STOP after publication receipts.
