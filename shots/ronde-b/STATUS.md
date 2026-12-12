# Ronde B — complete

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
