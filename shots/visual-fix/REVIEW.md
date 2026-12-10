# Tier 2 visual repair — verification complete

Baseline: bfcbbfbc6fdf30892aeca4777bfde310578a9c2f. No commit/push until
all final screenshots are reviewed and the unchanged suite passes all three sizes.
`tested-tree.json` hashes the final runtime under test.

## Items

1. Fitted jackets authored in Blender on imported Mixamo armatures fitted to
   the native body. Exact native anatomical skin weights transferred semantically;
   52 mapped joints per exported fighter. Rigid chest boxes removed. Taco covered.
2. Sign width 2.1m, lower mounting, horizontal safe framing. Main camera unchanged.
   All paired arena positions swept at 0.1-unit intervals: worst absolute projected
   x .9265 portrait, .6770 landscape, .8242 desktop. Dark meter backing added after
   landscape play exposed poor contrast over the bright truck counter.
3. Winning touch selector fixes SOUND height at 32px, clear of attack controls.
4. Title hidden before select; hidden panels cannot overlap; world render restored
   after portrait rendering. Six cards checked through real menu clicks.
5. Native human finger geometry retained on the fitted imported rig; limb-chain
   bind alignment and middle-finger wrist axis correct retargeting. Close-ups opened.
6. Captured motions retain elbow/knee bends and fist closure. Low lead guard lifted
   toward chin, breathing retained; walking/dodging retain guard. Hip travel restored,
   kick amplitude retained, spinal hit recoil strengthened, KO completes before result.
7. Spawn -0.9/+0.9 preserves existing contact separation.
8. Announcement text and class clear on deadline and menu changes.
9. Selection rebuild clears disabled/ARIA state; mirror restriction remains during
   rival pick only.
10. CPU decisions spaced 1.1–1.7s, damage halved, recovery respected. Local damage,
    movement speed and control bindings preserved.
11. Plain public-build keyboard check passed with errors: []. Existing S cancels E dash; repeated
    direction+E→S gives a short defensive retreat/guard rhythm without new bindings.

## Ten-point movement acceptance

| Scorecard | Evidence / remaining check |
| --- | --- |
| Bent knees | Fresh live roster pairs; diagnostic clip sweep; 22–64° structural idle audit |
| Front/back stance | Live roster pairs show asymmetric weight and staggered feet |
| Three-quarter torso | Live combat and cross sweep |
| Active fist guard | Fresh portrait pairs and CPU frames; both fists now chin/chest level |
| Hip/shoulder strike | Punch/cross diagnostic extension and retraction; live combat |
| Kick chamber | Eight-frame roundhouse/front-kick sweeps show bent knee before extension |
| Walk stride/bob | Captured alternating leg cycle plus restored hip travel; fresh sweep reviewed |
| Breathing idle | Captured idle body/knee/guard variation; fresh sweep reviewed |
| Hit / KO | Folded hit sweep; fresh public result shows loser on floor |
| Defensive rhythm | Existing direction+E→S cancel; three interrupted cycles verified in defense-results.json |

This is the task's movement scorecard, not a claim of complete Tekken mechanics
or production parity. No sidestep or wavedash system was added.

## Verification boundaries

- Fresh portrait CPU path passed: 36.192 game seconds, 9 real touch attacks,
  natural KO, rematch active, card reset, 32px sound, errors: [].
- Landscape CPU path passed: 27.456 game seconds, 7 real touch attacks, natural
  KO, rematch, card reset, 32px sound, errors: []. Fresh three-context suite passes; see suite-fresh/phone-results.json.
- Builder personally opened portrait select, combat frames, rematch/result and
  all three roster pairs. Independent reviewer opened all 24 CPU frames and those
  screens, confirming clothing, human hands, high guard, sign, HUD and grounded KO.
- `diagnostic-*` / `sweep-*` are OFFLINE exact-buildRig poses, not public gameplay
  or keyboard proof. The structural Node audit excludes main.js postprocessing.
- Blender `maxRawTransformVertexDelta` measures raw mesh/world transforms, not
  evaluated armature deformation. Blender costume/hand renders were opened.
- Per-action screencasts returning zero frames do not prove visible motion.
  CPU continuous recordings and separate diagnostic sweeps provide visual evidence;
  stale exploratory captures must be removed before release.
- Chromium/SwiftShader phone emulation; no real-device or real-time feel claim.
- Plain desktop keyboard events passed movement, five attacks, guard and receiving
  a hit. Three retreat/guard cycles preserved facing and moved backward, but only
  one interrupted the dash before completion under compositor delay; the fresh dedicated
  pipelined check now passes all three interrupted cycles. First eight keyboard screencast frames show
  selection and are not gameplay evidence. The dedicated check pipelines real
  CDP key events at host deadlines to avoid compositor-driven input delays.
- Retarget regression, seven combo-reset cases, and six-model structural motion
  audit pass. Loading gate, fallback assets, speeds and mirror rules preserved.

Fresh finish verification: suite-fresh/phone-results.json contains all three
contexts, errors [], and the supervisor exited 0. Fresh select and fight
captures at 390, 844 and 1024 were personally opened, together with all roster
pairs, hand close-ups, movement sheets, mid-round banner-clear and KO result.
The desktop diagnosis and exact timing numbers are in DESKTOP-DIAGNOSIS.md.
Old suite-final/ receipts are superseded historical evidence, not acceptance.
Defense now passes three cancels (78.4 / 98.8 / 93.2ms), errors [].
No runtime edits were needed in the finish session. Minor desktop MENU overlap
with the decorative RAMEN sign remains; the central sign/HUD are clear.
