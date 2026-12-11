# Ronde A movement checkpoint

Baseline: f6bf44d. Final runtime source SHA-256: 7a50d2c316ecc32b980c5b45a405309357b82690b19d3eca640262ff15feda91.

Scope: alternating grounded walk/backdash; lateral steps preserving the accepted side stance; distinct jump flight; upward launcher; longer cross with hip/chest turn; high block; kick/throw inspection and contact feedback. Also pulled-back winner camera, rendered countdown/CPU lock, completed loading hidden. Jab and idle clip hashes remain identical for all six chefs. No rounds B/C, OpenGame deploy/submit, 2D or protected video-analysis edits.

## Evidence and limits

- `rigs/results.json`: exact production builder, six actual skeletons against saved baseline; unchanged idle/jab hashes, cross reach 0.662–0.830m vs jab 0.460–0.491m, launcher fist about0.24m above head, roundhouse/contact knee179° and front-kick176°. Five supporting-surface walk samples per chef lie within 4 mm of floor. `rigs-negative.log` retains the baseline cross failure.
- `final-frames/`, `sheets/`: exact production rig builder, all six chefs; every action sampled at equivalent30fps. Native clip times are printed. The later `.42` roundhouse hit time aligns with the extended waist-height sweep; clip pixels are unchanged. These are diagnostic frames, not live match footage.
- `controller-frames/`: jump flight and paired throw diagnostic. Samples the shipped rig, jump arc and extracted production reaction functions. It does not establish real-time browser cadence or paired hand-grab physics.
- `public/`: plain public menu/key route at1024×576. Personally opened title-ready, countdown, stance, walk, sidestep, jump, block-push and contact. The block pose is clearly higher than guard. The jump still missed flight; it is not evidence of jump height. The long public test was interrupted at the command lifetime limit before throw/result receipt; not counted as a completed pass.
- `film/`: rejected compositor capture via public keys; not an acceptance pass. Compositor buffering can return earlier countdown frames under action labels; labels alone do not prove an action's pixels. Only personally inspected frame content is accepted.
- `film-rejected-mime/` is a discarded harness attempt with missing CSS; never accepted.
- First suite attempt `suite-1024.log` was deliberately interrupted on movement defects; not counted.

Parent personally opened desktop screenshots first and movement sheets for multiple chefs. Independent read-only reviewer opened complete Taco kick/throw sheets and samples across all six, identifying CPU reverse/stride/lane defects and the late roundhouse contact timing; these were corrected. Dessert's existing apron skinning hides portions of leg movement. Existing facial shells, barefoot/legging appearance, oversized tools/face overlap and simple materials remain Stage2 debt; no identity acceptance is reversed.

Browser evidence uses headless Chromium with SwiftShader and viewport emulation. No physical-device, audio listening or at-speed feel claim. Screenshot readback and compositor buffering can miss short live poses; per-frame diagnostics are explicitly separated from public-route state proof.

## Acceptance receipts

Final suite, natural KO, winner-camera pixel review, push and full Pages verification: pending. Revised paired throw replaces the rejected symmetric lift with lift→drop→ground hold→get-up and a floor burst/stop/sound; skinned body surface defines landing height. Earlier `controller-frames-rejected-throw/` is not accepted. This file is a working record until receipts below are filled.


## Final Ronde A receipts — 2026-12-12

Saved unchanged suite PASS 3/3, errors [], original arrival/recovery gates 2000/1000ms: `acceptance/suite-audit.json` and `acceptance/camera-isolation.json`. Suite and movement work were not repeated in the final session. Intro and contact saved passes retained (`acceptance/intro/results.json`, `acceptance/contact/results.json`).

Fresh natural public-key best-of-three PASS 1–0 → 1–1 → 2–1, all KO, final match complete, REMATCH resets pips, errors []: `acceptance/rounds-final/results.json`. Previous browser session had ended after 1–0; its incomplete evidence remains separate. Final run saved the complete receipt and BEST OF THREE PASS before outer exit 143 during browser cleanup.

Personally opened all three `acceptance/rounds-final/round-*.png` result screenshots. Winner bodies/feet and result labels are readable. Raised tools touch/clip the top edge in rounds 1/2; fallen Taco feet extend past the left edge in round 2; result panel occludes part of fallen Ramen in rounds 1/3. Final REMATCH is visible. Camera distance assertion >=4.5 passed all three rounds. These are framing limits, not a perfect full-scene framing claim. Hashes and personal review: `acceptance/winner-camera-review.json`.

Progressive loading PASS at 390/844/1024, errors []: `acceptance/loading/results.json`. Five models held while first fighter becomes pickable, first pick retained, six cards complete, loading bar and label hidden, fight entered. Chromium/SwiftShader viewport emulation only; no physical-device, audio listening or at-speed motion claim. Final push and Pages receipts belong in `../combined-build/STATUS.md` after publication.
