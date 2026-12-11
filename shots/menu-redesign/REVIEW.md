# Stage 3 menu review

Baseline `8c9f365` (Stage 2 identity live). Request and before image: Rey's `1000273460_0_bops.jpg`, personally opened before editing; brief `TEKKEN-MENU-REDESIGN-TASK.md` and `FIX-CHAIN-TASK.md` read fully from the adjacent 2D repository without modifying it. Generated six-chef reference contact sheet personally opened; final menu uses existing live 3D rigs, no new downloads.

Before: opaque menu background and single frozen arena render; title covers arena sign, no visible fighter pair, stray 3D badge, small select portraits. After: transparent directional gradient, dedicated menu camera, Taco/Ramen idle face-off, real arena sign framed in an unobstructed window, larger firm VS CPU/LOCAL 2P actions, short keyboard/P2 hint with touch help only on touch devices; prime-stall story hook, larger six-chef portraits with role, exact stats and ULT name. Prototype label markup and 3D badge removed. No new modes, assets or gameplay thresholds.

Personally reviewed final title/select at 390×844, 844×390 and 1024×576. All requested text/buttons fit, title neon sign readable, fighters visible, badge/prototype absent. Paired title frames plus advancing read-only menuAnimationTime show idle animation changes; this is not a human at-speed motion verdict. Initial rejected captures exposed sign/tool overlap and landscape overflow; final images replace those captures after correction.

| Viewport | Title | Select | Motion frame |
|---|---|---|---|
| 390×844 | [title](final/390-title.png) | [select](final/390-select.png) | [next pose](final/390-title-motion.png) |
| 844×390 | [title](final-844/844-title.png) | [select](final-844/844-select.png) | [next pose](final-844/844-title-motion.png) |
| 1024×576 | [title](final/1024-title.png) | [select](final/1024-select.png) | [next pose](final/1024-title-motion.png) |

Read-only independent review: [INDEPENDENT-REVIEW.md](INDEPENDENT-REVIEW.md), no blocking Stage 3 issue. Largest remaining gap: Taco's wok covers part of his face during idle guard. Stage 2 simplified faces/materials and approximate grips persist. This is a scoped menu improvement, not a claim of visual parity with Tekken/CROSSWIND or whole-game final quality.

Unchanged full suite PASS 3/3, zero errors, thresholds arrival/recovery 2000/1000 ms. Ten-cross span/recovery: 390 1483/428.8 ms; 844 1469.1/432.4 ms; 1024 1452.8/431.2 ms. Fresh sequential viewport run, `suite/phone-results.json`, `suite.log`, process exit 0. Natural best-of-three PASS: public keys, KO 1–0 → 1–1 → 2–1, rematch reset, zero errors (`rounds/results.json`, completed log). All three result screenshots personally opened after resume. Progressive loading PASS all three viewports, zero errors (`loading/results.json`, process exit 0); first pick retained while five models were held, completion 6/6 and fight reached. Pages verification passed; release receipt below. Menu public-route checks pass all three sizes; no new browser errors. Final capture process saved all three receipts before ending with SIGTERM (143) during shutdown; standalone regression run follows, not counted as a full chain pass. Earlier port-collision launch stopped before running anything and was retried after prior server exited.

Evidence environment: Chromium/SwiftShader viewport emulation with local Three mirror, real model/rig loaders and public inputs. No physical-phone, heard-audio or at-speed smoothness verdict. Existing primitive scenery/material quality, detailed animation/hold/collision/flicker audits and later CPU/arena/depth rounds remain outside Stage 3. No OpenGame deploy/submit, 2D/protected video-analysis edits or fallback deletion.

## Resumed final review

Parent personally opened all nine final title/title-motion/select captures above after VM restart, desktop primary. 844 and 1024 standalone capture processes exited 0. The resumed combined capture ended 143 during 844; its completed 390 receipt remains valid. A concurrent 844 attempt failed EADDRINUSE before any checks, then sequential retry passed. These process failures are not full-run passes. Final `final/results.json` is the standalone desktop receipt; 390 completion marker is retained in `final-menu-results.json`, 844 receipt in `final-844/results.json`. No fresh independent reviewer was spawned in this finish session; the linked earlier independent review applies to the checkpoint JS/layout.

Saved full-suite and KO evidence is from the checkpoint JS tree, retained rather than rerun; resumed runtime changes are title copy plus device-specific hint CSS only. All six names, role nicknames, HP/power/speed and exact ULT names fit. No new assets/downloads. Existing loading wording still says LOADING FIGHTERS… 6/6 at completion. Pixel and animation-state evidence proves changing poses, not smooth hardware performance.

Final loading run: [{'width': 390, 'titleToUsableMs': 999, 'vsCpuToFirstPickableCardMs': 44}, {'width': 844, 'titleToUsableMs': 848, 'vsCpuToFirstPickableCardMs': 100}, {'width': 1024, 'titleToUsableMs': 992, 'vsCpuToFirstPickableCardMs': 35}]. Title actions usable immediately; first-card times include artificial network holds, SwiftShader and screenshot readback and are not clean hardware loading benchmarks. No extra asset requests added.

## Release

Runtime commit `206503ff8b9ef06d9cc8f421c30a9f9ad709f9bb` pushed to origin/main. Pages deployment `48817496837` succeeded. Full `tests/verify-pages.py` exited 0: 93 files matched, 38,990,927 runtime bytes; local HEAD equals remote main. Live main.js 97,517 bytes, SHA-256 `85ea7c87065c8a3f996f5c73ee90a97d866c75b059bac6022ab7a537d90d67b2` identical to local. Receipt: `pages-206503f.json`. Two earlier checks correctly failed on stale index.html during publication.

Stage 3 complete; STOP.
