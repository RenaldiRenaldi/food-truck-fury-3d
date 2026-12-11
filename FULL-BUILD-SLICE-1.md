# Food-Truck Fury 3D — Full build, Slice 1

Continued from prototype checkpoint `861f728` and the uncommitted Slice 1
worktree. Scope: six Tier 1 chefs, Vs CPU, Local 2P and one Neon Night Market.

## What is implemented

The title leads to six fighter cards, then a choice of rival. Vs CPU plays a
natural round to KO or the 60-second timer. Local 2P uses a shared keyboard.
Health, power and movement speed differ by fighter. Both fighters have health,
synergy and combo displays. The sound toggle, result menu and rematch are present.

The market adds service trucks, counters, bowls, awnings, signs, string lights,
pavers and background vendors. Lighting uses a warm key, cool fill/rim,
environment reflection and real mesh shadows. Chef hats and short apron bibs
follow each rig. Sam's sword and its outline were removed before import.

| Fighter | Fixed Tier 1 model | ULT sequence | Effect |
| --- | --- | --- | --- |
| Taco Titan | `1dt-kitchen-home-cook.glb` | throw, launch, cross, finisher | wok, slam rings, tortilla confetti |
| Ramen Ronin | `1dt-arcade-champion.glb` | jab, cross, dash, roundhouse, finisher | noodles and red flame ribbons |
| Kebab Knight | `1dt-film-studio-stunt-performer.glb` | dash, front kick, cross, finisher | skewers and grill embers |
| Dessert Duchess | `1dt-day-of-the-dead-baker.glb` | jump, jab, launch, finisher | pink/white sugar and ice |
| Sashimi Sensei | `night-market-cook.glb` | guard, cross, front kick, finisher | water arcs and cold mist |
| Smokehouse Sam | `1dt-cossack-dancer.glb` | taunt, throw, launch, finisher | smoke rings and BBQ embers |

ULT names are EL GRANDE FEAST, INFERNO RAMEN, SKEWER STORM, SUGAR RUSH,
OMAKASE and SMOKEHOUSE INFERNO respectively. Their motion sequences, drawn
effects and synthesized ULT tones differ. All six load 25 mapped bones and 16 clips.

## Fixes made while completing the checkpoint

The ordinary 1.1-second combo timeout now skips a charged or active ULT for
both players. The gate remains 100 synergy OR ten impacts with gaps no larger
than 1.1 seconds. Using ULT consumes synergy and combo. Jab remains 0.30 seconds,
cross 0.34 seconds, normal hit-stop 80 ms, and ordinary attacks use latest press
wins without a queue.

Screenshot review exposed inverted limbs in the five new chefs despite passing
rig counts. Their bind axes differ from the prototype's skeleton. The new
`src/retarget.js` transfers world rotation relative to each skeleton's bind
pose, then reconstructs local rotations. Sashimi keeps the proven prototype
retargeting. A regression covers opposite leg axes and reversed skeleton order.

The harness had been narrowed to landscape during prior diagnosis. All three
required contexts are restored, with a mandatory three-result assertion. The
combo assertion requires the retained counter as well as ten timestamped
impacts and zero synergy; no gameplay threshold was relaxed.

## Controls

P1: A/D move, J jab, U cross, I launch, O throw, Space jump, E dash,
Q ULT, K roundhouse, L front kick, hold S guard. Touch buttons control P1.

P2: Left/Right arrows move; Down arrow or Numpad 0 guards. Numpad 1/2/3
are jab/cross/roundhouse; 4/5/6/7/9 are launch/throw/jump/dash/ULT.
Top-row digits 1–7 and 9 provide the same attacks without a numpad.
Escape returns to the menu. Local 2P requires a shared keyboard.

## Verification and evidence

Final suite and Pages receipts are recorded below after completion.

Final observed receipt from `shots/phone-results.json`: `PASS 390 844`,
`PASS 844 390`, `PASS 1024 576`; all three have `errors: []`. Each combo
probe recorded combo 10, synergy 0 after the latch, and ULT simulation duration
2.661–2.670 seconds. The guard checks and bind-axis regression both pass.

The committed tree is `b6bb28b` before this report-only receipt commit. GitHub
Pages byte verification passed for that tree: remote HEAD matched and all
runtime files served from `https://renaldirenaldi.github.io/food-truck-fury-3d/`
matched local bytes (11,633,838 runtime bytes checked).

Run the browser suite with:

```bash
timeout 1500s env THREE_MIRROR="$PWD/node_modules/three" node tests/phone-check.cjs > suite.log 2>&1
node tests/retarget-check.mjs
node tests/combo-reset-check.cjs
```

`THREE_MIRROR` serves the pinned Three.js 0.160.0 package locally during tests;
the public game retains its pinned CDN import map. The suite first uses the
normal menu route for roster, CPU round, P2 movement/damage and two ULTs, then
uses the explicit `?lab` regression route for the prototype cadence and FX.
The combo gate probe begins with one CDP key press; nine follow-ups dispatch
DOM keyboard events at the observed impact frame to avoid compositor delay.
These follow-ups are synthetic events, not ten independent physical presses.

Fresh screenshots include `shots/slice1-title.png`, `slice1-select.png` and
`slice1-pose-{taco-ramen,kebab-dessert,sashimi-smoke}.png`. These show the normal
menu and player camera with two fighters and the arena. Explicit ULT stills
are game canvas plus effect canvas; they exclude the DOM HUD and have state
receipts in `shots/slice1-evidence.json`.

An independent read-only reviewer opened all three new stance pairs and both
ULT stills at full size. The prior inverted-limb blocker is absent in these
captures; the two ULT effects are visibly distinct. The bind-relative transfer
was also independently reviewed. This is a still-frame review, not a verdict
on every animation at speed. Background vendors and some arena details remain
simple primitive geometry; no claim of AAA visual parity is made.

The explicit ULT capture command wrote both screenshots and a zero-error
receipt, but exited 143 during shutdown. Its process-level result is incomplete;
the three-context browser suite is the authoritative pass/fail run.

## Honest limits

- Browser tests use Chromium/ANGLE SwiftShader in a VM. Phone-sized layouts
  and touch inputs are emulated; no real iPhone/Android hardware pass is claimed.
- Software rendering is slow; measured FPS here does not establish laptop or
  phone performance. Capture readback also adds cost.
- These are stylized low-poly Tier 1 characters, not Tekken-quality realistic
  people. Cloth is skinned rather than simulated; kicks on long garments are
  limited, and every frame of every pose has not been independently reviewed.
- Unique ULT definitions exist for all six; the required visual ULT evidence
  covers Taco and Ramen. A full visual sweep of all six ULTs remains unverified.
- Sound triggers are checked, but no human listening verdict or real-time
  judgment of animation feel is claimed in this session.
- The AI is a simple approach/attack/guard/dash opponent, not an adaptive
  Tekken AI. Shop, coins, additional arenas, Arcade, Training and translations
  are outside Slice 1. No OpenGame deployment or submission was performed.

## Tier 2 completed — 2026-12-10

The supplied uncommitted Tier 2 Rocketbox casting is now verified: sports-male
(Taco), male-adult (Ramen/Sam), military-male (Kebab), chef-female (Dessert), and
construction-male (Sashimi). Tier 1 backups remain in assets/models/tier1-fallback/.
Only Sashimi's remaining retarget exception needed repair: the legacy prototype
path applied incompatible world transforms and scaled Bip01_Spine about 100x.
Sashimi now uses the existing bind-relative retargetChef path; the other five
fighters and the working pose() removal were preserved.

All six render whole in the reviewed selection and combat screenshots. The full
unchanged suite passed 390x844, 844x390 and 1024x576 with zero errors; authoritative
receipt: shots/tier2-sashimi-fix/suite/phone-results.json. ULT simulation durations
were 2.669, 2.665 and 2.667 seconds. After a VM restart, only the remaining public
ULT captures were run; the suite was not repeated. All six Taco/Ramen ULT impact
screenshots were personally reviewed at the three viewports, with distinct
feast/noodle effects and complete bodies. Their JSON sidecars confirm the effect
state; the capture command exited 0 with zero errors.

Evidence and bounded diagnosis: shots/tier2-sashimi-fix/REVIEW.md. These remain
Chromium/SwiftShader emulation and still-frame observations; physical-phone,
every-frame animation and human listening approval are not claimed. No Slice 2,
OpenGame deployment or jam submission was performed. Pages byte verification
is performed after pushing this release; its receipt is kept outside the commit
so it can identify the exact verified HEAD.

## Tier 2 loading gate finished — 2026-12-10

Loading-gate release `4556d931975bf8cd01e0ced8e8122a346c2131fa` preserves
the supplied implementation: both mode buttons stay disabled until fighters
are ready, progress runs from 0/6 to 6/6, and an early selection screen shows
a loading placeholder that fills with six cards without returning to title.

This fresh finish-only session read and validated the existing authoritative
receipt `shots/loading-gate/suite-fresh/phone-results.json`: all three contexts
(390x844, 844x390, 1024x576) completed with errors: []. Combo gates retained
combo 10 with synergy 0; ULT simulation durations were 2.667, 2.667 and 2.662
seconds. The unchanged suite was not rerun because the receipt and screenshots
agreed. All three `slice1-*-select.png` screenshots were personally opened;
each visibly contains all six fighter cards and portraits.

The slow-load receipt `shots/loading-gate/reproduction-results.json` also
passes all three viewports with zero errors. Its three loading screens, three
ready screens and the 390px defensive placeholder were personally opened and
reviewed before commit or push. The recorded disabled controls, progress and
in-place six-card selection agree with those images. These are existing
Chromium/SwiftShader evidence checks, not new physical-phone tests.

After pushing the loading-gate release, GitHub Pages deployment succeeded and
`python3 tests/verify-pages.py` exited 0: every checked file matched local
bytes and remote main matched the release HEAD. The receipt is retained at
`/tmp/food-truck-loading-gate-pages-4556d93.json` outside the commit. This
report update is a documentation-only follow-up; final HEAD is checked again
after pushing it. No loading-gate implementation edits were needed in this
finish session. Tier 1 fallback models remain present.

## Tier 2 visual repair — final local verification, 2026-12-10

This repair began from the committed loading-gate tree `bfcbbfb`. The loading
gate and six Tier 1 fallback files remain intact. No Slice 2 or OpenGame
publication is included.

- Dressing: replaced the floating chest boxes with fitted Blender-authored
  jacket surfaces, weighted to imported Mixamo armatures fitted to the native
  anatomy. Taco wears an orange shirt. All six preserve native human fingers.
- Market sign: reduced width to 2.1 metres, lowered it, and constrained its
  horizontal framing as fighters travel, without changing the gameplay camera.
- Sound: explicit touch selectors enforce a 32px utility button and place it
  clear of the attack controls.
- Transition: hide the title before showing selection; hidden panels cannot
  animate over the next screen; restore the world render after portrait renders.
- Arms and movement: align bind-pose limb directions before transferring
  captured rotations; use the middle finger as the wrist chain axis. Retain
  captured elbow bends and closed fingers, lift the low guard toward the chin,
  retain it in walking/dodging, restore hip travel, and keep full kick amplitude.
  Hit recoil bends the spine; the KO finishes before the result overlay.
- Spawn: fighters begin at -0.9/+0.9, with the existing contact separation.
- FIGHT: clear both announcement content and its visible class on the deadline
  and whenever a menu opens.
- Cards: clear disabled/ARIA state when rebuilding selection. Mirror selection
  remains disabled only while choosing the rival.
- CPU: decisions are spaced 1.1–1.7 seconds apart, attacks finish before another
  decision, and CPU damage is halved. Local 2P damage and movement speeds remain.
- Keyboard: verify the plain public build through real browser key events.
  Existing direction+E followed by S supports short retreat/guard pulses; this
  introduces no new binding or sidestep system.

Final live play passed at 390×844 (36.192s, nine attacks) and 844×390
(27.456s, seven attacks), both natural CPU KOs followed by rematch. Both report
zero browser errors, six cards, restored card selection and a 32px sound control.
The plain desktop keyboard route also passed movement, five attack keys, guard
and receiving a hit, with zero errors. Builder and independent reviewer opened
the final phone screenshots and all ten exact-game-rig motion sheets.

Fresh finish session: full suite **3/3 PASS**, exit 0, errors `[]`, from
`shots/visual-fix/suite-fresh/phone-results.json`. No reused viewport receipts.
The runtime and verification-script hashes match `tested-tree.json`.

| Viewport | Punch ten-tap span | Cross ten-tap span | ULT simulation duration |
| --- | ---: | ---: | ---: |
| 390×844 | 1487.2ms | 1399.5ms | 2.664s |
| 844×390 | 1395.4ms | 1503.9ms | 2.669s |
| 1024×576 | 1891.2ms | 1478.0ms | 2.657s |

Every burst delivered ten inputs and ten starts; the 2000ms arrival limit,
1000ms recovery limit and no-queue assertion remain unchanged. The isolated
desktop context also passed every gameplay gate: punch 1507.4ms / cross
1477.5ms, recovery 391.3ms / 486.3ms, errors `[]`. Its process exited 1 at the
old final assertion that demanded three contexts even for a one-context filter;
the harness now correctly requires all requested contexts (three when unfiltered).

Diagnosis: browser/host dispatch artifact, not a cadence regression. Comparing
bfcbbfb with the repair preserves 300ms punch / 340ms cross cadence, immediate
restart and latest-press cancellation. The stale retry and its two Chromium
trees were stopped before isolation. Full-suite desktop punch dispatch took
1494ms but acknowledgement took 1910ms and delivered span reached 1891.2ms,
showing variable browser delivery delay while recovery stayed 388.8ms. The old
failure retained no exact overrun number; it cannot be reconstructed. Details
and limits: `shots/visual-fix/DESKTOP-DIAGNOSIS.md`.

Dedicated plain-public-build defense check passed three real CDP dash→guard
cancels after 78.4, 98.8 and 93.2ms. Position moved -0.900→-1.521, facing
stayed +1, errors `[]`; receipt: `shots/visual-fix/defense-results.json`.
The screencast returned zero frames; no motion-recording claim is made.

This finisher personally opened fresh select/fight screenshots at all three
sizes, the other roster pairs, mid-round banner-clear frame, KO result, hand
close-ups and diagnostic movement sheets. All twelve repair items remain
accepted within the documented browser-emulation scope. Minor decorative
RAMEN-sign/MENU overlap on desktop remains; the central NEON sign and combat
HUD are clear. Retarget regression, seven combo-reset cases and six-model
structural motion audit also passed freshly.

No runtime changes were needed after the supplied visual repair. This finish
session added timing receipts and corrected filtered-suite counting. The
loading gate, phone behavior, input bindings and all six Tier 1 fallback models
are preserved. No OpenGame deployment or submission was performed.

Pages verification (parent, 10 Dec 2026 ~15:40 WIB, after a VM restart
interrupted the finish session during its Pages check):
`python3 tests/verify-pages.py` exited 0 — head
`fc1b99c5e72f8f9a4f35fe4f78a20188ef475ecc`, 93 files matched, mismatches
none, errors none, 38,930,305 runtime bytes. Live preview HTTP 200, live
`src/main.js` contains "LOADING FIGHTERS", live `src/roster.js` lists all
six Tier 2 fighters. Local HEAD, remote main and Pages all agree on
`fc1b99c`. The Tekken visual overhaul is complete and live.


## Tekken deep fix — finish-4 commit and Pages receipt

Verified 2026-12-10 15:56 UTC. All supplied changes and evidence were committed and
pushed as `c5b0d89e5d39ebde10d37dc6141a7e033a614ac9`. This finish session changed no code and did not rerun the gameplay suite.

Existing fresh suite receipt: `shots/deep-fix/finish3-suite/phone-results.json`,
**3/3 PASS**, errors `[]`. Every punch/cross burst delivered ten starts from
ten taps, below the unchanged 2000ms limit. ULT durations remain within
2.5–3.5 seconds.

| Viewport | Punch ten-tap span | Cross ten-tap span | ULT duration |
| --- | ---: | ---: | ---: |
| 390×844 | 1471.1ms | 1486.5ms | 2.667s |
| 844×390 | 1484.9ms | 1437.4ms | 2.672s |
| 1024×576 | 1299.0ms | 1411.2ms | 2.655s |

The finish-3 task records builder review of select/fight/KO/YOU WIN screenshots
at all three sizes, including Kebab. That review was not repeated here.

`python3 tests/verify-pages.py` **exited 0** after the GitHub Pages build and
deployment completed (Actions run `48585398845`). All **93 files matched**,
with **38,949,291 runtime bytes**, no mismatches or verification errors.
The verifier confirmed local HEAD and remote main both equal
`c5b0d89e5d39ebde10d37dc6141a7e033a614ac9`. The first attempt found the previous
`index.html` while deployment was queued; the post-deployment attempt passed.
Full per-file byte counts and SHA-256 receipt from the successful run:
`/tmp/food-truck-finish4-pages.json` (outside the repository).

This receipt is a documentation-only follow-up to the verified runtime commit.
No OpenGame deployment or submission was performed; Tier 1 fallback models
remain present.


## Tekken deep fix — fresh-browser finish (base 08e2230)

This finish starts from the supplied dirty tree; the prior diagnosis session was
not resumed. The existing sign, captured combat pose and reaction corrections
are retained. No additional game-runtime change was made by this finisher.

**HARNESS CHANGE:** `tests/phone-check.cjs` now launches fresh Chromium per
viewport (390/844/1024) and closes the public-route browser before the cadence
phase. `tests/deep-fix-play.cjs` uses fresh Chromium per viewport too; the
focused `tests/ko-timer-check.cjs` already does so. This mitigates degradation
of a long-used Chromium/SwiftShader GPU instance, not a game-code slowdown.
The supplied diagnosis shows fresh desktop punch/cross spans of
1507.2/1474.7ms (`shots/diagnosis2/fresh-desktop.log`), versus 2924ms in the
long-used desktop-only harness, and 3508.8/3703.3/5016.8ms in earlier complete
harness attempts. Instrumented render stall: 5088.4ms versus maximum simulation
cost 77.7ms. Viewport order was not the cause. All arrival (2000ms), recovery
(1000ms), ULT and timer gates remain unchanged. Earlier failed and incomplete
receipts remain evidence; they are not relabelled as passes.

Fresh acceptance evidence is in `shots/fresh-browser-finish/`. Scope is desktop
Chromium/SwiftShader with emulated phone sizes, not real-phone performance.
The dedicated timer phase measures over ten seconds after the intro has ended
and the timer is already decreasing, without screenshots or combat. The older
0.604 ratio after a round restart is not valid timer evidence.

Fresh offline checks: bind-axis retargeting PASS; six-rig pose acceptance PASS
(with six known-bad baseline faults rejected); repeated-hit recovery PASS
(0.78-radian baseline drift to zero, launcher retained). Suite, KO and Pages
receipts are recorded below after completion. No OpenGame deployment or
submission; Tier 1 fallback assets remain present.

The first fresh-per-viewport complete attempt still failed desktop delivery:
3987.5ms, ten taps/ten starts, recovery 397.8ms. Its original receipts are in
`shots/fresh-browser-finish/failed-suite/` and `failed-suite.log` (exit 1).
No orphan browser remained afterward. The fresh desktop cadence process also
now waits for eight actual game renders after asset readiness before timing
input: asset-loaded did not establish GPU/shader readiness. This is an
additional disclosed harness warm-up, not a game fix or a timing-gate change.
The full suite is rerun from 390, not assembled from partial passes.


### Commit-only acceptance review — 2026-12-11

This finisher personally read both authoritative raw receipts and their exit-0
markers, without rerunning the suite or KO check and without changing code.
`shots/fresh-browser-finish/suite/phone-results.json` records **3/3 PASS**, errors
`[]`; every punch/cross burst has ten taps and ten starts below 2000ms, with
recovery below the unchanged 1000ms gate.

| Viewport | Punch span | Cross span | ULT duration | Timer/wall ratio | KO round duration |
| --- | ---: | ---: | ---: | ---: | ---: |
| 390×844 | 1395.3ms | 1481.1ms | 2.661s | 0.99976 | 15.2658s |
| 844×390 | 1498.7ms | 1493.3ms | 2.669s | 0.99220 | 15.6906s |
| 1024×576 | 1489.4ms | 1482.7ms | 2.657s | 0.99537 | 12.3883s |

`shots/fresh-browser-finish/ko/results.json` records errors `[]` at all three
sizes, rival HP zero, `Taco Titan WINS` by `KO`, and `K.O.` with the visible
`ko-call show` classes and respective font sizes 70.2/151.92/184.32px. All six
`ko/{390,844,1024}-{ko,you-win}.png` images were personally opened. The YOU WIN
panels visibly confirm the KO winner; KO stills show the defeat sequence but
do not visibly retain the transient K.O. banner. Giant-banner styling is
therefore supported by the recorded DOM measurements, not those stills.

The disclosed harness mitigation remains fresh Chromium per viewport, a fresh
desktop cadence browser after capture, and eight observed desktop game renders
before input timing. Arrival/recovery thresholds were not changed. Earlier
failures remain committed as diagnosis evidence. No old session was resumed,
no OpenGame deployment or submission was performed, and Tier 1 fallback models
remain present. The Pages receipt follows after pushing this acceptance tree.


### Pages byte receipt — commit-only tail

After pushing acceptance commit `2d26f2375a14207fc7b90e328a106ef97f4e99c6`,
`python3 tests/verify-pages.py` **exited 0**: **93 files matched**, **38,955,852
runtime bytes**, with local HEAD equal to remote `main`. Full file sizes and
SHA-256 values are committed in `shots/fresh-browser-finish/pages-2d26f23.json`.
GitHub Pages build/deployment run `48635290172` completed successfully. The
first verifier attempt encountered the previous `src/main.js` during deployment;
the subsequent complete attempt passed every file. This documentation/evidence
follow-up changes no runtime bytes and is pushed separately; its final HEAD and
remote equality are checked after push. No gameplay suite was rerun.

## Tekken gap round 2 — finish 3 (base 310b2b5)

Started from the supplied dirty working tree without resuming the previous
session. The fresh gameplay suite and held-request loading check were preserved
and not rerun. This finisher changed only portrait generation/framing and the
obsolete CSS rule hiding the P1 name; fight logic is unchanged from the supplied
suite-tested tree. Detailed diagnosis: `shots/gap-round2-finish/FINISH3-REVIEW.md`.

| Gap | Honest status |
| --- | --- |
| 1 Progressive selection | Implemented; existing held-request checkpoint passes. |
| 2 Impact readability | Implemented; existing suite passes. Perceptual sound acceptance remains unverified. |
| 3 Movement and spacing | **Partial**: new bindings/dashes/CPU spacing exist; natural stepping and sustained mid-range quality are not established. |
| 4 Attack animation | **Partial**: turn/knee/launcher code exists; full extension, natural turn and guard-return motion acceptance remain unverified. |
| 5 Living idle | **Partial**: vertical breathing bob exists; weight transfer and foot/heel articulation are missing. |
| 6 Sound/announcer | **Partial**: sound defaults, unlock, effects, speech and synthetic crowd are wired; nobody listened in this finish, browser speech varies. |
| 7 HUD | Two reported defects repaired: refreshed cloned skin bounds and head/shoulder framing; removed the rule hiding the P1 name at 390px. Visual evidence and focused acceptance below. |

Existing authoritative suite: `shots/gap-round2-finish/suite/phone-results.json`,
3/3 PASS, errors `[]`, unchanged arrival/recovery thresholds 2000/1000ms.

| Viewport | Punch span | Cross span | ULT duration |
| --- | ---: | ---: | ---: |
| 390×844 | 1498.9ms | 1492.9ms | 2.664s |
| 844×390 | 1401.9ms | 1467.6ms | 2.655s |
| 1024×576 | 1398.0ms | 1479.4ms | 2.670s |

Existing progressive-loading evidence: `shots/gap-round2-finish/loading.log`.
Title-to-usable: 885/889/742ms; first pickable card after mode selection:
104/99/92ms at 390/844/1024. This is the controlled **held-request scenario**:
five models and all rigs held, Taco selectable beside five skeleton cards,
progress 1/6, then all six ready after release, zero errors. These are not
real-world download times. Portrait normalization retains progressive scheduling.

The dedicated KO harness had impossible range preconditions (punch at 2.10m;
throw loop demanded ≤1.05m against 1.08m collision separation) and missed short
animation observations. Its replacement uses public menus and real keyboard
movement/throws, no injected HP/state. A separate ten-second quiet round measures
timer/wall time with the original ±6% gate. Failed intermediate attempts are
retained and explained, not counted as passes. The external agent-generation
deadlock cannot be diagnosed from repository logs; no engine deadlock is proven.

Scope remains Chromium/SwiftShader viewport emulation, not physical phones,
listening or animation viewed at speed. No OpenGame deploy or submission.
All six `assets/models/tier1-fallback/` files remain present.

### Focused HUD / KO acceptance

Personally opened all six current `shots/gap-round2-finish/ko/` select/fight
screenshots at 390/844/1024. Heads and upper bodies replace clothing crops;
Taco/Ramen HUD circles show heads; both names remain visible including P1 at
390. Sashimi retains the model's closed visor. Also reviewed 390/844 giant KO
and YOU WIN screenshots. Current HUD proof is `*-select.png` / `*-fight.png`;
old guard/attack images predate the repair and are historical only.

| Viewport | Dedicated timer/wall ratio | KO font at full opacity | Natural result | Giant KO screenshot |
| --- | ---: | ---: | --- | --- |
| 390 | 1.000550 | 70.2px | Taco Titan WINS / KO / YOU WIN | Personally reviewed, PASS |
| 844 | 1.000137 | 151.92px | Taco Titan WINS / KO / YOU WIN | Personally reviewed, PASS |
| 1024 | 0.999519 | 184.32px | Taco Titan WINS / KO / YOU WIN | **Incomplete**: capture arrived after result transition |

`ko/results.json` retains the successful natural-result/DOM/timer receipts,
zero browser errors at all three sizes. 390 completed in the initial focused
run; 844 and 1024 completed separately after capture failures. This is not a
single uninterrupted 3/3 process pass. Dedicated timer intervals contain no
combat/capture and retain the original ±6% gate. A later desktop attempt also
measured 0.999836 but failed visual observation; it is not the accepted receipt.

The desktop screenshot labelled KO was personally rejected and renamed
`1024-ko-late-result.png`: it actually shows YOU WIN. Its later diagnostic
records `screen: result`, empty status text, opacity 0 by the time the query
executes. CDP rendering/readback and host scheduling allowed the 4.2s finish
phase to expire before visual capture; a test-only debugger observation attempt
also missed the CSS-visible moment. Therefore desktop giant-KO pixel proof is
explicitly incomplete, although DOM styling, natural KO and YOU WIN succeeded.
No fight change or full-suite rerun was made to work around a capture problem.
The failed attempts and precise scope remain in FINISH3-REVIEW.md and logs.

### Pages acceptance receipt

Runtime/evidence commit `f4f15aaf62a9808b2e2e5ed5a3aabf35d48574b7` was pushed with local HEAD equal to
remote main. GitHub Pages run `48715710905` succeeded. After the initial check
found old index bytes during deployment, `python3 tests/verify-pages.py`
**exited 0**, matching all **93 files**, **38,967,451 runtime bytes**.
Receipt: `shots/gap-round2-finish/pages-f4f15aa.json`. This report/evidence-only
follow-up changes no runtime bytes; final HEAD is pushed and verified again,
with its exact-HEAD receipt retained at `/tmp/food-truck-finish3-final-pages.json`.

All six current HUD captures and all three YOU WIN captures were personally
opened. Desktop giant-KO screenshot proof remains incomplete as disclosed
above; gaps 3/4/5/6 remain partial. No OpenGame deployment/submission.


## Combined build — Stage 1 finish-only, 2026-12-11

Reviewed the Stage 1 diff from baseline `3847958` against the saved checkpoint.
Runtime remains the tested checkpoint: CPU mid-range retreats/whiff punishment,
interrupted-launcher reset, baked lower stance and stronger attack turns,
one latest pending P1 attack in public matches, 1.6s combo window, block
pushback/stun/blue FX, larger portrait framing and KO callout/zoom, no loser
slide, synthesized footsteps, expanded announcer and first-to-two round wins.
Lab cadence keeps immediate restarts; P2 buffering is not implemented.
Only the launcher regression's defective baseline reference needed correction
from moving HEAD to fixed `3847958`; its five-chain negative control passed
freshly. No additional gameplay or Stage 2 identity edits were made.

Audited existing receipts in `shots/combined-build/stage1/` (long browser tests
not rerun in this finish session):

| Check | Accepted evidence / limit |
| --- | --- |
| Suite | `suite/phone-results.json`, three viewport results, errors `[]`; final 390 rerun plus retained 844/1024 results. Arrival 2000ms / recovery 1000ms unchanged. |
| CPU/buffer | `gameplay/results.json`, 247 spacing samples, median 2.551m; running roundhouse preserved and pending jab replaced by cross. |
| KO/timer 390/844 | `ko/results.json`, natural KO and YOU WIN; timer ratios .999088 / .993185. |
| Desktop timer | `ko/1024-timer.json`, bare ten-second ratio .995537. |
| Desktop KO | `ko/1024-ko-verified.png` (compositor 009), giant K.O. personally reopened; frame 011 shows KO / Taco Titan WINS / YOU WIN. Polling assertion FAILED and is retained; separate pixel review supplies acceptance. |
| Best of three | `rounds/results.json`, 1–0 → 1–1 → 2–1, NEXT ROUND/REMATCH and reset verified. |
| Progressive loading | `loading/results.json`, all three viewports PASS; retained first selection, completion 6/6, zero errors. |

This finisher reopened select/fight/KO at 390/844/1024 and all three result
views. Six exact roster names are visible. Portrait fighters reach roughly
**40–45%** of screen height in the reviewed frame; **55–70% is NOT achieved**.
Closer framing trades size for edge cropping and feet/control overlap.
Stance and attack code improvements do not establish a uniform 15–20° lean,
exact stance width or every-frame motion quality. High/mid/low guard remains
unimplemented. Announcer wiring is checked, but no human listening verdict,
recorded shouts or dedicated KO sting is claimed; browser TTS varies by device.
The supplied script lists 23 distinct phrases / 25 events despite its 26 heading.
Local-P2 text and lingering impact/combo effects remain presentation limits.
These are Chromium/SwiftShader emulation results, not physical-phone or
real-hardware performance acceptance and not Tekken parity.

Stage 2 outfits, faces and weapons have **not started**. Existing diagnosis
images and an unrun identity-capture harness are preparation only. This session
ends after Stage 1 commit/push/Pages verification and records that receipt below.
No OpenGame deploy/submission, 2D edits or video-analysis evidence changes.


### Stage 1 Pages receipt and stopping point

Runtime/evidence commit `199a425c24d2e47f314f88c3274e441cfd5b6fa3` was pushed to main.
Pages deployment `48753546160` succeeded; the full verifier exited 0 with
**93 matching files / 38,972,158 runtime bytes**, local HEAD equal
to remote main. Receipt: `shots/combined-build/stage1/pages-199a425.json`.
Live `src/main.js` is **96,197 bytes**, SHA-256
`01640611be76662fd7dec4c8482fd19f3386f81eea3f5898e7e0482866958f18`,
identical to local. Two earlier checks correctly rejected old CSS while the
deployment was still running; the post-deployment check passed.

This receipt update changes documentation only. Stage 1 is live with the
limits above: portrait height ~40–45%, **55–70% NOT achieved**. Stage 2 remains
not started, and this session stops here.
