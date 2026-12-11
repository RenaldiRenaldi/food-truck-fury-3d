# Ronde A gate-fix review

Scope is the 716c5f1 checkpoint only. No rounds B/C, OpenGame deploy/submit, 2D repository or protected video-analysis work.

## Implementation

Grounding finishes the displayed pose after controllers/mixers: neutral ankle orientation on support feet, a two-link standing-leg finish, then actual skinned sole vertices set root height. Root translation tracks the floor without changing idle/jab animation tracks. Small contact shadows follow each grounded foot. Airborne jump/launch/slam and KO keep their own motion.

Block raises both hands above guard. Connected hits get a gold eight-ray spark/core and stronger short flash. CPU whiffs do not get contact sparks. Result camera centers both fighters and fits their separation plus body/tool reach. Fight meters move off signs; portrait meters use the header gap. Result controls occupy a small top panel with fight HUD/FX hidden.

All eight tools remain fixed children of hand bones: smaller per-chef scale, fixed grip rotation fitted against full pose sweeps; Dessert grips the bag waist. No independent prop animation, no changes to accepted jab/base stance tracks.

## Evidence and limits

`rigs-final/results.json`: all six chefs pass unchanged idle/punch clip hashes against the original baseline, stronger cross/launch/kick metrics. `live-rig-audit.json`: 936 poses across six actual rigs, independent full-skinned sole measurements after production live finish, support soles at 0.006m; both feet checked in idle/block. Floating and detached negative controls rejected. First two audit attempts were killed while assertion formatting traversed a huge cyclic bone hierarchy; fixed assertion reports a boolean failure with a short message. These attempts are not passes.

`weapons-fitted/{id}-review.jpg`: all cross (12) and launch (27) frames personally opened for every chef, 234 images total; both Taco props and both Sam cleavers visible. Tools follow the captured arm swing and recovery, compact sizes, no obvious face/body/floor intersections in these reviewed views. `weapons-recovery/`: all twelve throw (31 frames) and ultimate (23 frames) sheets personally opened, another 324 frames; total 558 reviewed weapon frames across 18 sheets. `weapon-visual-review.json` records sheet hashes. Independent full-mesh grounded tool-floor audit passes at every sampled pose, minimum clearance 0.062709m. These are exact-builder pose diagnostics; their feet precede the separate live grounding finish. Fitting sphere/capsule probes in `weapon-fit.json` are exploratory guidance and are NOT an exact mesh collision verdict.

`accepted-live/`: public menu/local match with real keys at 1024×576, 390×844, 844×390; no health or clock mutations. Idle/block/walk and retained contact frames; natural KO through throws; one real jab then retreat to opposite edges and let the real clock expire for wide result. Early result screenshots revealed a panel overlapping the loser, and portrait meters overlapping touch buttons. Final desktop and portrait result captures keep both fighters clear. Final landscape fight/result captures personally opened: meters clear of signs/touch controls, both fighters/tools below result panel. Fresh portrait fight review caught a more-specific older sound-button rule overlapping the meter; its specificity is corrected, with final recapture passed in `portrait-final/390-idle.png` and `390-block.png` (personally opened). Earlier captures/logs retain rejected trees and interrupted runs, not acceptance.

Suite PASS 3/3, errors [], unchanged arrival/recovery limits 2000/1000ms: `suite/phone-results.json`. Runs isolated by viewport; 390 process saved PASS before aggregate check rejected the then-missing 844 receipt. Final 844 process completed aggregate checks with exit 0. All six ten-tap bursts started 10/10 attacks: arrival spans 1401.9–1495.7ms, recovery 390.9–494.5ms. Natural public-key KO passed all three widths in `accepted-live/results.json` (six actual throws each); opposite-edge TIME framing also exercised at spacing 8.4. No health/clock writes. Final portrait sound placement recapture PASS, idle/block personally opened. `final-visual-review.json` records screenshot hashes and source lineage. CSS-only specificity fix after desktop/390 suite affects portrait sound placement; gameplay/timing code unchanged. Commit/push and full Pages byte verification pending.

All browser evidence is headless Chromium/SwiftShader viewport emulation. No physical-phone, audio-listening or at-speed viewing claim; motion reviewed as ordered frames. No independent-agent review.
