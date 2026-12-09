# Food-Truck Fury — 3D prototype

Built for Rey's review before approval of a full 3D build. One character and one simple night-market arena. The separate 2D fallback is not edited or redeployed. No OpenGame deployment or submission is performed.

## Implementation

Static HTML, CSS and ES modules, with Three.js 0.160.0 pinned in a CDN import map. The GLB, all sixteen FBX files and six OGG files are local relative assets. GLTFLoader loads the supplied character; FBXLoader loads the supplied Mixamo clips; SkeletonUtils.retargetClip converts every clip at 30 FPS.

The GLB has ten skins sharing a 25-bone hierarchy. The FBX clips have bones but no skin. The source FBX group is assigned its skeleton so the animation mixer sees the real hierarchy. Name matching accommodates the loaders sanitizing `mixamorig:Hips` to `mixamorigHips`.

A raw retarget onto a SkinnedMesh initially doubled the target's bind orientation and distorted the limbs. That result was rejected. The working conversion passes the target bone hierarchy to SkeletonUtils, preserves target bone lengths, and copies world orientation without multiplying the GLB bind orientation a second time. Hip travel is converted from FBX centimeters to the target body's meter scale. Walk, idle and guard retain vertical motion while horizontal root travel is removed. All ten skins continue to use the same animated bones.

Idle, walking and guard loop. Punch, roundhouse, front kick, hit reaction, taunt, dying and victory use one-shot clips with 160 ms blends. The ladle is hidden for barehanded readability. Horizontal controls move one character on one ground line; the camera follows and changes distance smoothly against the arena center. Two health bars and a timer are explicitly demonstration UI.

Web Audio decodes the supplied music and combat OGG files. The first control gesture starts the loop and enables attack audio; sound can be muted. Guard plays a simulated impact after holding S. KO waits for the dying clip to finish, plays body-fall, holds the fallen pose and blends back to idle.

## Verification

Rey approved the character posture and body shape in the Vivo playtest on 9 December 2026 at 19:26 WIB. Rey rejected the portrait strip layout and missing touch controls. This follow-up implements FIX-PHONE v2 only.

- Touch mode now uses `ontouchstart`, `navigator.maxTouchPoints`, or `(pointer: coarse)`, independently of viewport width. Touch stages fill the viewport in both orientations; portrait gets a compact HUD. All five circular translucent targets are 52 px on the verified phone layouts, with a 48 px minimum. Pointer up/cancel/lost capture, tab hiding and focus loss release held controls.
- Local Chromium touch emulation passed at **390×844 portrait** and **844×390 landscape**. Actual CDP touch events activated PUNCH, KICK, BLOCK and both movement arrows; positions changed in the expected direction. Touch cancellation released guard. No keyboard input was used for phone checks. **1024×576 non-touch desktop** passed J/K/D and hid touch controls. Screenshots: `shots/phone-portrait.png`, `shots/phone-landscape.png`, `shots/desktop-1024.png`. The repeatable check is `tests/phone-check.cjs`.
- The pending animation clock correction (`activeAction.time`) and stopping faded actions are retained. Model, clips, audio assets, combat rules and arena are unchanged in the phone fix.
- Initial live Pages boot used the real pinned CDN, loaded all ten clips and 25 mapped bones, and logged **zero browser errors**. Original live captures at 1024 and 512 px are retained in `shots/prototype-1024.png` and `shots/prototype-512.png`.
- Observed VM software-rendered FPS: **2.0 at 1024×576**, **2.6 at 512×768**. This environment has no GPU device. These numbers are not a phone/laptop performance claim. Initial page resource decoded size: **6,699 KiB**, plus approximately 2.2 KiB HTML; asset files total **5,096 KiB**. CDN resource bytes are included; screenshots/docs are not loaded by the game.
- Earlier bone-motion sampling assertions were inconsistent at approximately 2 FPS. Pose capture already showed punch hand x moving from approximately 0.43 to 0.69, and Rey approved the posture. These assertions are an instrument/timing limitation, not a failed rig verdict. Original ratio thresholds remain intact; the bone-motion suite was not rerun for the phone fix.
- Live Pages phone-fix verification passed all four contexts: 390×844 touch portrait, 844×390 touch landscape, 1024×576 non-touch keyboard, and 1024×576 touch (proves controls do not depend on a 700 px breakpoint). Each touch run verified all five controls and guard cancellation. Zero console, page or request errors. Screenshots were recaptured on Pages, and `shots/phone-results.json` contains the live URL and measured button bounds. The VM proxy required a certificate override in the test browser only; production code and CDN URLs are unchanged. `curl` confirmed identical bytes for HTML, CSS, main.js and GLB; local/remote HEAD matched. Desktop emulation verifies layout/input; Rey must still confirm the updated live page on the actual Vivo. Nobody has listened to the mix during this build.

## Scope and limitations

- This is one character with demo health UI, not a combat system: no enemy, collision/hurtboxes, damage exchange, launcher or juggle logic.
- The supplied cook is a low-poly stylized character. Real mocap improves anatomical motion but does not turn the mesh into a realistic AoF3 fighter.
- The walking clip is ordinary forward locomotion, not a bespoke guarded fighter shuffle; moving left turns the body smoothly to face left and uses the same authored forward cycle. Feet can skate and abrupt input changes are only crossfaded.
- The supplied rig has no finger chains. Hands remain the mesh's authored shape. The rigid apron can intersect the thighs during high kicks; there is no cloth solver or contact IK.
- No get-up clip was supplied. R resets from the fallen pose to fighting idle; it does not perform a mocap stand-up.
- With one fighter, camera zoom uses distance from the arena center as a stand-in for opponent separation. Full AoF3 framing needs two fighters and shared distance bounds.
- Block sounds are a simulated test impact. Attack sounds and starbursts now use per-clip normalized impact cues, not collision with an opponent. These cues need human motion review; actual contact/hurtboxes remain future work.
- Lighting uses simple practical fills and a cheap contact ellipse, not an art-finished market scene. No advanced post-processing.
- Desktop touch emulation can verify layout and button events. Real Android/iOS performance, memory and audio output still need a device test.
- Automated audio checks prove decoding, source start and a nonzero digital signal. No person has listened during this build. Motion is checked from sampled frames, not watched at speed by a human.

## Before a full build

Next direction, after Rey's verdict and separate approval: keep the same concept as the 2D game, with Tekken-style fighting. This direction is recorded only; no full-build work is executed in the phone fix. Rey's review of the live prototype comes first. A full build needs fighter-quality meshes and skinning (especially hands and apron), a curated combat locomotion set and get-up clip, per-character motion review, two-fighter framing, input buffering and recovery rules, contact/hurtbox events, combos and juggle logic, authored sound timing, plus testing on real phones and ordinary GPU laptops. These are not approved by completion of this prototype.

## FIX-FIGHT — 9 December 2026 (historical; input/effects superseded below)

Only the requested facing, input, buttons, impact effects and ULT changes are included. All sixteen supplied FBX clips are retargeted onto the existing cook. New keyboard mappings: **U CROSS, I LAUNCH, O THROW, Space JUMP, E DASH, Q ULT**. Existing A/D/arrows, J/K/L, S, T/R/V/H remain. KICK is explicitly the roundhouse; L retains front kick.

Facing interpolates to ±π/2 in 130 ms. Movement remains 1.15 units/sec, bounded at ±2.1. A single FIFO owns one-shot attacks and completion, so each tap completes a full cycle; restarting an action stops it before reset. The queue also retains presses throughout the last 150 ms and hit-stop. It deliberately retains earlier rapid taps too, so a five-tap burst produces five attacks. Excessive tapping can therefore create a backlog; this is a prototype tradeoff. Cadences are 0.72 s jab, 0.85 s cross/launch, 0.95 s roundhouse, 0.8 s front kick, 1 s throw, 1.15 s jump, 0.65 s dodge and 1.35 s ULT; mocap playback is rescaled to these durations.

THROW uses the supplied aggressor only, trimmed to source frames 35–100 (2.133 s) and played in one second. There is no victim or actual throw interaction. DASH is the supplied in-place sidestep and JUMP uses captured hip motion; neither adds a new movement mechanic. Armada remains the supplied spinning martial-arts kick for ULT; no replacement animation was invented.

Impact cues attach yellow/white starbursts to the animated fist/foot, with 80 ms hit-stop, heavy shake and layered ULT audio. ULT adds a 0.95-unit camera push-in, a larger 18-ray burst, warm screen glint, strongest shake and 140 ms stop. Simulation uses 1/120-second slices, input/UI use browser events, and burst fade uses presentation time; the impact is rendered before subsequent simulation advances. The VM's slow software renderer cannot display every frame of a 240 ms burst. No bone-motion measurement suite is rerun.

SINERGI gains JAB +12, CROSS +14, roundhouse +16, front kick +14, LAUNCH +22 at the impact cue. The original demo-meter damage values remain. ULT unlocks at 100 synergy **or** ten impacts with gaps ≤1.1 simulation seconds, latches ready, and resets synergy/combo/readiness on use. THROW contributes zero synergy and is used to verify the independent combo route. No opponent exists, so opponent-blocked +5 has no trigger in this prototype.

Full-build direction remains deferred: same concept as the 2D game with Tekken-style fighting, subject to Rey's separate approval. This patch adds no fighter, arena, shop or mode and performs no OpenGame deployment/submission.

New clips retain vertical hip travel but remove horizontal root displacement so spins, cross and throw remain in the one-lane camera framing. This prevents the authored multi-metre aggressor/Armada travel taking the fighter out of view. Their body rotation and limb tracks are retained. Revisit travel per move only when actual opponent/contact gameplay is built.

Local FIX-FIGHT verification passed 390×844 touch portrait, 844×390 touch landscape and 1024×576 keyboard desktop with zero page/console/request errors. Each context completed exactly five JAB and five KICK cycles, returned to idle, passed both facing directions, all new actions/SFX, guard release, 16 loaded clips, exact synergy gains, locked/ready/reset ULT and the independent combo-ten route at zero synergy. Read-only instrumentation recorded repeated paused animation samples with **zero animation-time drift** and the queued follow-up completed. Screenshots include both facings, normal impact and ULT at each size. Local observed software FPS: 4.6 portrait, 4.8 landscape, 2.6 desktop. Software-renderer FPS remains an instrument limitation, not a device performance claim.


### FIX-FIGHT first-round evidence (historical)

The retained compositor capture `shots/fight-390-ult.png` shows the enlarged yellow/white burst, warm full-screen glint and closer framing during Armada. It is selected from the pre-restart frame sequence (frame 3), rather than a delayed screenshot taken after the effect disappeared. `shots/fight-390-impact.png` retains frame 0 with a normal jab burst and the gold ready state. Portrait, landscape and 1024 desktop layout/facing captures are also retained. These selected transient frames were captured locally from the same published source; they are not claimed as live Pages captures.

The complete three-context pass is recorded in `shots/phone-results.json` with its local URL. A subsequent public Pages run passed portrait, including real input delivered during hit-stop; the restart interrupted the remaining live pass. Partial live action/facing captures are retained, but they do not constitute a completed three-context live test. The pending test script now also saves compositor frame sequences to avoid missing brief effects; transient frame selection still requires visual inspection. No failed timing assertion was weakened and no bone-motion suite was rerun.

Publication is checked with `python3 tests/verify-pages.py`: it uses curl to compare HTML, CSS, main.js, all model/animation/audio assets, the fight screenshots and this report byte for byte, and checks local HEAD against `origin/main`. Real phone performance and human audio/motion approval remain outstanding. The measured VM FPS and all single-fighter limitations above still apply.


## FIX-FIGHT-2 — latest verdict, 9 December 2026

Rey's 21:17–21:25 playtest rejected the FIFO backlog, obstructive stars and single-kick ULT. **The previous FIFO rule is cancelled.** Every ordinary attack press now stops all old animation actions and starts the selected clip at frame zero, full weight, in the input event. It cancels any remaining hit-stop too. No queue, replay or 150 ms buffer exists. At most the current attack completes after the last tap; jab cadence remains 0.72 seconds plus an 80 ms impact pause, roundhouse 0.9 seconds plus the pause. Restarted attacks that never reach impact earn no synergy. Read-only instant-start snapshots capture time zero and one running action inside the event, avoiding misleading late polling at the VM's low FPS.

All ordinary impacts use two thin grey-white curved air streaks: initial opacity 0.32, width 0.36 world units (less than one quarter of the cook's 1.78 height), life 160 ms. There are no normal starbursts, normal screen flashes, or opaque impact fills. The existing 80 ms hit-stop, heavy shake and SFX remain. These are stylized projected arcs at the animated hand/foot, not a physical wind simulation.

One ULT press now runs **Uppercut → Back Hand Cross → Roundhouse → Armada**, using four existing mocap clips. Stage playback times are 0.50 / 0.55 / 0.65 / 0.95 seconds (2.65 simulation seconds of motion, plus three 80 ms pauses and a 140 ms finisher pause, approximately 3.03 seconds elapsed on a normally rendering browser). Input is intentionally locked during this cinematic and restored afterward; this is the sole automatic sequence. Early stages have their own wind/impact sounds, Armada leaves an orange foot trail, and the finisher layers radial orange/red/yellow glow, curved flame tongues, rising white steam, gold shafts and airborne embers. The flame construction follows the visual ingredients of the 2D `drawUltimateFX` function, read as reference only; the 2D files are untouched. The finisher also has the strongest shake, a camera push-in, layered kick/punch/fall SFX and the banner **ULTIMATE · NIGHT MARKET INFERNO**.

The 16 source clips, character, arena, music, original demo-meter damage and ULT gate remain. Cinematic preliminary hits do not charge synergy or add demo damage; the finisher retains the previous ULT's 12-point demo damage. Ordinary gains remain JAB +12, CROSS +14, roundhouse +16, front kick +14 and LAUNCH +22. Full synergy or combo ten unlocks ULT; use resets both. The combo-ten route is tested with successive zero-gain throws at actual impact times, not ten queued inputs.

The older five-taps-equals-five-cycles assertion has been removed from `tests/phone-check.cjs`. Its replacement requires exactly one completion after the final tap (therefore ≤1), no later action starts, no queue, and idle within 1.1 seconds of the last input (the task's approximately one second). The test sends actual CDP touch or keyboard events and never changes simulation time. Screenshot capture records rendered compositor frames to preserve brief FX. The VM still cannot establish smoothness or audio quality on Rey's actual phone; the four accelerated mocap cuts also need his motion verdict. Fire is a procedural screen projection, not volumetric 3D fluid simulation, and no opponent/contact gameplay has been added.

The recovery failure inherited from the previous session was traced to the timer dropping elapsed time above 100 ms, which extended attacks under slow software rendering. Simulation now consumes elapsed time in the existing 1/120-second slices, and synchronizes the old action before an input restarts the new clip. The 1,100 ms test limit has not been relaxed. This does not make a blocked browser thread responsive or establish real-device frame pacing.

Verification method: phone-layout action, spam and synergy-ULT checks use actual CDP touch events; desktop uses keyboard. The independent zero-synergy combo-ten rule uses exactly ten real keyboard presses in all viewports, with the last ten impact timestamps also checked for gaps ≤1.1 seconds. Repeated CDP touch round-trips at the VM's roughly 3–5 FPS broke streaks before ten even though all ten touches registered. Switching this isolated rule check to keyboard avoids that compositor-dependent driver delay; it does not prove a ten-hit touch combo on a real phone. No game clock, combo window, unlock condition or assertion threshold is modified by the test.

### Final FIX-FIGHT-2 local result

`tests/phone-check.cjs` completed with exit status zero in all three required contexts, with **zero console, page or failed-request errors**. `shots/phone-results.json` contains this completed local run, not a live Pages browser run.

| Context | JAB idle after final tap | KICK idle after final tap | Completions after final tap |
| --- | --- | --- | --- |
| 390×844 touch portrait | 808.5 ms | 987.9 ms | 1 per spam test |
| 844×390 touch landscape | 810.4 ms | 988.3 ms | 1 per spam test |
| 1024×576 keyboard desktop | 823.7 ms | 989.6 ms | 1 per spam test |

All contexts passed: 16 loaded clips, both facings, immediate kick-to-jab cancellation at animation time zero/full weight, no queue or later actions after stop, ordinary wind limits, exact synergy gains, action sounds, guard cancellation, locked/ready/reset ULT, and the independent combo-ten route at zero synergy. ULT recorded four distinct stages ending Armada and approximately 2.66 simulation seconds of motion, within the unchanged 2.5–3.5-second gate.

The final portrait evidence was opened and visually inspected: `shots/fight-390-wind.png` (compositor wind frame 2) shows thin translucent arcs without a large star and a readable full body; `shots/fight-390-ult-middle.png` (compositor Inferno frame 5) shows the Cross-stage pose and wind; `shots/fight-390-ult-fire.png` shows layered fire, white steam puffs, gold shafts, embers and the exact Inferno banner. The fire is deliberately large and overlaps the upper body during the finisher. Steam uses simple translucent ovals and flames use flat projected shapes; this is a prototype effect, not finished volumetric art. Accelerated four-clip transitions, actual phone touch-combo feel, phone performance and human listening remain unapproved. No full build, OpenGame deployment or submission was performed.

Publication verification: implementation/evidence commit `a9d5224` was pushed to `origin/main`; GitHub Pages completed successfully. `python3 tests/verify-pages.py` exited zero, comparing 64 files (HTML, CSS, JavaScript, every model/animation/audio asset, fight screenshots and this report) byte for byte, with 8250765 runtime bytes and matching local/remote HEAD. This is publication integrity evidence; the three-context browser pass above was local with the pinned Three.js files mirrored from the installed package. The report update is committed separately and the same byte/HEAD verifier is rerun against that final commit.


## FIX-FIGHT-3 — 9 December 2026 (current behavior)

Ordinary JAB now plays its existing mocap clip in **0.30 seconds**, CROSS in **0.34 seconds**, using the unchanged clip-duration/playback-duration formula. The other ordinary cadences and the 80 ms normal hit-stop remain unchanged. Latest press wins immediately, including during hit-stop: no queue, buffer or lockout was added. A new press cancels the previous clip, so at tapping rates faster than a whole clip plus hit-stop, the old recovery is interrupted; ten starts do not mean ten completed clips. Actual phone judgement of whether these accelerated strikes read as ten distinct full punches remains necessary.

The four ULT stages and their durations remain launch → cross → roundhouse → Armada; synergy 100 OR combo ten still gates the cinematic. The finisher now has 26 larger/taller flame tongues with bright cores, a wider glow, 72 rising spark shapes, up to 96 larger foot-trail embers lasting 0.8 seconds, a ground-projected expanding shockwave ring, 16 gold rays reaching beyond every screen edge, stronger screen flash, a larger glowing banner, and 6.5%-height letterbox bars through the cinematic and residual fire. Fire lasts 1.1 seconds. The existing 140 ms finisher hit-stop is followed by 0.35× simulation for 0.25 seconds of wall time; presentation effects keep moving. The slow timer expires automatically and post-cinematic JAB is checked. Early wind and spinning-foot fire remain distinct.

The new spam gate sends ten actual CDP touch taps on 160 ms host deadlines, checks exactly ten matching input/start events within 2,000 ms and idle within 1,000 ms of the final received input. At 1024×576 it temporarily enables browser touch emulation and reloads to reach the actual touch buttons, then restores and reloads the original non-touch desktop for the existing keyboard checks. No game time is changed. Captures run separately from the bare timing gate. Existing facing, restart, no-backlog, wind, synergy, audio-source, four-stage ULT, input-lock and independent zero-synergy combo-ten checks are retained without relaxed thresholds.

Limitations: Chromium/SwiftShader desktop emulation proves event delivery and layout, not Vivo/Android frame pacing, thermals, memory or touch feel. Screen-projected fire/rays/steam remain procedural flat shapes, not volumetric art, and deliberately overlap the upper body. Fast input can interrupt recovery by design. No person listened to audio or watched motion at speed during this session; screenshots are sampled rendered frames. The single-character demo still has no opponent or real contact/hurtboxes. No OpenGame deployment or submission was performed.
