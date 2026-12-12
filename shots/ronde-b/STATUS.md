# Ronde B — street arena finish

Baseline: `082d7c4` (accepted Ronde A). Runtime: `446265389d25361e14740d9ada715c0d8fd48141`. Scope stops at Ronde B.

## Changes

- 27 instanced market people: rear/side spectators and two visible stall attendants. Idle sway, outward raised-arm heavy-hit reaction, longer overhead KO cheer; side spectators have trouser legs.
- Attendants serve at the windows; counter steam rises and existing bulbs/lanterns pulse.
- SENJA / HUJAN / FESTIVAL title controls reuse existing lights. Hujan adds rain and cooler lighting/wetter floor.
- Accepted sign-safe HUD rail and whole-pair result framing retained; finish camera pulls back. Ronde A motion, wardrobe/tool clearance, contact sparks and shadows preserved. `src/wardrobe.js`, `src/retarget.js` and `tests/phone-check.cjs` are unchanged from the accepted baseline.

## Verification

- Original suite: **PASS 3/3**, 390×844, 844×390, 1024×576; zero errors. Receipt: `suite/phone-results.json`, log: `suite.log`. All six ten-tap cases delivered 10/10: arrival 1396.2–1480.4 ms, recovery 386.4–490.0 ms. Original limits remain 2000 ms / 1000 ms.
- Hosted player route: **PASS**, three moods, crowd count 27, zero browser errors. Browser-loaded SHA-256 matches checkout for index, main, market, wardrobe and CSS (`live/live-results.json`). Natural KO used real keys: one roundhouse plus five throws; Taco Titan wins; result camera distance 7.2.
- Parent personally opened hosted captures at all three required sizes: desktop title/idle, hit cheer, overhead KO cheer, complete winner+loser result; portrait and landscape title/fight; rainy and festival fresh fight captures. Independent reviewer also opened desktop and mobile captures. HUD/neon clearance, stall attendants/steam and full fighter framing pass.
- One actual rendered WebGL frame per reaction is retained with its read-only state (`desktop-hit-crowd-0.png`, `desktop-ko-crowd-0.png` and matching state JSON). These intentionally omit DOM overlays; full-page idle/result captures establish HUD framing.
- Earlier hujan/festival screenshots contained stale spark shapes and are rejected. Accepted variants are `desktop-hujan-fight-fresh.png` and `desktop-festival-fight-fresh.png`: four fresh compositor frames each; raw combat-fx canvas has zero alpha pixels before/after and burstVisible=false. Receipt: `live/fresh-variants.json`.
- Pages runtime receipt: `pages-runtime.json`, **93 files byte-identical**, runtime bytes 39,030,813, deployed runtime commit `4462653`. Final evidence commit changes no runtime files; re-run `python3 tests/verify-pages.py` after its push for the final HEAD receipt.

Transport limitation: Chromium direct HTTPS navigation fails with ERR_TUNNEL_CONNECTION_FAILED in this VM. Live captures use the existing curl HTTPS forwarding shim to serve actual hosted bytes into Chromium; CDN Three is mirrored locally. This verifies hosted content, browser rendering and real menu/key input, not direct Chromium network transport or physical phones.

No OpenGame deploy/submit. No changes to the 2D repository or `shots/video-analysis-20261211/`. Preexisting Ronde A status edits and unrelated untracked work remain outside this commit. STOP; no Ronde C work.

## Street arena finish — 12 December 2026 (current release)

- Arena direvisi dari latar lapak di dinding belakang menjadi jalan pasar malam terbuka: aspal 24 × 48 m bertekstur, marka tengah melintang ke kedalaman, marka tepi, trotoar/kerb dan drainase. Gerobak berkanopi, bangku plastik, kabel lampu, lentera kertas berusuk, spanduk, dan ruko dua lantai memanjang di kedua sisi. Unit model memakai orang dewasa sekitar 1,78 m sebagai jangkar skala; kios ±2,4 m dan bangunan dua lantai ±5,6–6,2 m. Sign arena menjadi “PASAR MALAM”.
- Penonton tetap 27 orang: kerumunan berdiri sepanjang trotoar, dua penjaga lapak, dan tiga pejalan kaki yang melintasi jalan di kejauhan. Gerak/sorak saat pukulan keras dan KO dipertahankan. Tiga rel lampu kecil dan lampion besar yang terbaca melintang di atas jalan.
- Final spark fix: normal contact radius reduced from .24–.30 m to .12–.15 m, eight rays and a smaller core/glow. The finish transition clears prior hit bursts and emits one compact spark instead of twelve overlapping effects, keeping the fallen fighter readable.
- Current evidence supersedes earlier street/mood screenshots: `finish/local/desktop-{senja,hujan,festival}-{title,fight}.png`. Each capture waits for four fresh compositor frames; each mood boots a fresh page. Parent personally opened all six, the retained spark/KO frames, full result, and portrait/landscape fight captures. Street markings, carts on both sides, lanterns, PASAR MALAM sign and crowd remain as accepted.
- Public player route: PASS at 1024×576, 390×844 and 844×390; 27 spectators, all three moods, zero browser errors, browser-loaded runtime hashes match checkout (`finish/local/live-results.json`). Heavy-hit cheering and sustained victory cheer pass. Natural KO through six real keyboard throws: Taco Titan wins with rival health zero and ~24 seconds remaining; result camera distance 7.2. The screenshot readbacks are isolated from the KO round so they cannot consume its timer.
- Original suite rerun: **PASS 3/3**, 390×844, 844×390 and 1024×576, zero browser errors (`finish/suite/phone-results.json`). The completed checkpoint portrait receipt is retained; landscape and desktop were rerun in `finish/suite-resumed.log` after the interrupted 844 capture. All six ten-press cases delivered 10/10 starts: arrival 1409.9–1483.8 ms, recovery 381.9–485.5 ms. Spam kick recovery peaked at 998.8 ms. `tests/phone-check.cjs`, `src/wardrobe.js` and `src/retarget.js` were independently compared byte-for-byte with accepted baseline `082d7c4`; original arrival/recovery limits remain 2000/1000 ms.
- Fresh finish-session natural KO: **PASS**, six real keyboard throws, rival health zero, 32.8018 seconds left, Taco Titan wins, zero browser errors (`finish/fresh-ko/results.json`). Parent personally opened `finish/fresh-ko/single-spark-ko.png`: one compact eight-ray spark on the fallen fighter, with both bodies readable. The retained frame composites the actual rendered game and effects canvases and omits DOM overlays. Runtime hashes match the earlier full player-route receipt. Reproduction: `node tests/street-finish-ko.cjs`.
- Published runtime commit: `9c72627`. GitHub Pages reports built; full HTTPS byte verification **PASS**, all 93 files byte-identical, runtime size 39,036,235 bytes (`finish/pages-runtime.json`; verifier exit 0). Local HEAD and origin/main matched during verification. This following evidence-only commit changes no runtime files; its final-HEAD verification receipt is `finish/pages-final.json`.
- Browser verification uses Chromium/SwiftShader emulation, not physical phones. Current screenshots use local default player route with CDN Three mirrored locally. Earlier hosted transport limitation remains documented above.
- No OpenGame deploy/submit. No changes to the 2D repository or `shots/video-analysis-20261211/`. Preexisting Ronde A status edits and unrelated untracked work are excluded. STOP after this release; no Ronde C work.
