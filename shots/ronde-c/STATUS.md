# Ronde C + crowd / English signs — resumed verification

Baseline: `6966773`. Scope: finish checkpoint depth plus Rey's mandatory spectator and sign corrections. No new fighter, mode, asset request or combat balance change.

- CPU remembers the last 12 started attacks. Four uses and 60% frequency permit a read, at most once every seven simulation seconds: guard against strikes, backdash against throws, then a telegraphed cross counter. Caption: `CPU membaca: <attack>`.
- Context captions/optional existing speech cover first blood, three-hit combo, comeback, low HP, ULT ready and round point. Captions use a bounded FIFO and persist for actual rendered frames.
- 27 visitors have eyes, smiles, skin tones, several hair silhouettes and hat colours, coloured trousers or bare lower legs, and varied shirts. Independent sway, clap, raised arm, hop and head-turn idles plus staggered spontaneous cheers run without combat; heavy hits and KO amplify reactions.
- All arena text uses English, including NIGHT MARKET, CHICKEN SATAY, HOT NOODLES, GRILLED TAKO, FRESH ICE, FOOD FESTIVAL and STALL. Longer text is constrained inside its sign border.

Current verification:

- Combined-tree crowd check PASS: `crowd-local/results.json`; all seven required labels recorded from actual canvas text draws, old labels absent; six distinct idle frames, zero damage/event reactions, real three-jab combo event, browser-loaded runtime hashes equal disk, no browser errors.
- Personally opened desktop 1024×576 captures: eyes/smiles and varied hair/hats/legs are clear; frames `crowd-local/desktop-idle-3.png` through `-5.png` show independent arm, head and body motion with no combat. Motion reviewed from successive frames, not watched at speed. Independent reviewer also opened the desktop CPU-read screenshot and confirmed face/colour corrections and English signs.
- Fresh depth run PASS: `finish-depth/results.json`; actual menu/keyboard input triggers read + cross counter, first blood, comeback, low-health, ULT ready and round point. Six throws produce a natural KO in 8.4642 seconds, zero rival HP, zero browser errors; main/market/CSS loaded hashes match disk. Personally opened all six desktop depth captures, including both fighters fully framed in the KO result. The enclosing tool session received SIGTERM after the PASS receipt was written, so its process exit is not claimed as zero.
- Original suite: PASS 3/3 (390×844, 844×390, 1024×576), process exit 0, no browser errors (`finish-suite/phone-results.json`, `finish-suite.log`, `finish-suite.exit`). `tests/phone-check.cjs` remains unchanged (arrival 2000 ms, recovery 1000 ms; SHA-256 `884e45689387724b017bcf13dabda9c2a47270e950c0e0ec39e9260f66aae16d`).
- Rejected diagnostics: `finish-local` / `finish-local-1169` had stale capture/readback and rematch telemetry races; no acceptance claim uses them. New Ronde C tests wait for a first simulated fight tick before reading spacing.
- Pending: commit/push, live Pages desktop captures, full Pages byte comparison.

Independent reviewer opened the idle sequence, comeback, low-health, ULT and KO captures and found no new scope blocker. Spectators remain stylised simple geometry; no claim of photoreal anatomy or smoothness judged at normal speed. Audio has not been judged by listening in this pass.

No OpenGame deploy/submit. No 2D repository edits. No changes under `shots/video-analysis-20261211/`. Pre-existing unrelated working-tree files are preserved.
