# Food-Truck Fury — 3D prototype

Built for Rey's review before approval of a full 3D build. One character and one simple night-market arena. The separate 2D fallback is not edited or redeployed. No OpenGame deployment or submission is performed.

## Implementation

Static HTML, CSS and ES modules, with Three.js 0.160.0 pinned in a CDN import map. The GLB, all ten FBX files and the five OGG files are local relative assets. GLTFLoader loads the supplied character; FBXLoader loads the supplied Mixamo clips; SkeletonUtils.retargetClip converts every clip at 30 FPS.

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
- The walking clip is ordinary forward locomotion, not a bespoke guarded fighter shuffle; moving left uses the same authored cycle. Feet can skate and abrupt input changes are only crossfaded.
- The supplied rig has no finger chains. Hands remain the mesh's authored shape. The rigid apron can intersect the thighs during high kicks; there is no cloth solver or contact IK.
- No get-up clip was supplied. R resets from the fallen pose to fighting idle; it does not perform a mocap stand-up.
- With one fighter, camera zoom uses distance from the arena center as a stand-in for opponent separation. Full AoF3 framing needs two fighters and shared distance bounds.
- Block sounds are a test impact; attack sounds play with the action input. There are no authored hit-frame events or actual contact sounds yet.
- Lighting uses simple practical fills and a cheap contact ellipse, not an art-finished market scene. No advanced post-processing.
- Desktop touch emulation can verify layout and button events. Real Android/iOS performance, memory and audio output still need a device test.
- Automated audio checks prove decoding, source start and a nonzero digital signal. No person has listened during this build. Motion is checked from sampled frames, not watched at speed by a human.

## Before a full build

Next direction, after Rey's verdict and separate approval: keep the same concept as the 2D game, with Tekken-style fighting. This direction is recorded only; no full-build work is executed in the phone fix. Rey's review of the live prototype comes first. A full build needs fighter-quality meshes and skinning (especially hands and apron), a curated combat locomotion set and get-up clip, per-character motion review, two-fighter framing, input buffering and recovery rules, contact/hurtbox events, combos and juggle logic, authored sound timing, plus testing on real phones and ordinary GPU laptops. These are not approved by completion of this prototype.
