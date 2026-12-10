# Bounded Sashimi repair — fresh session, 2026-12-10

Started from the uncommitted Tier 2 tree at HEAD 26bf1ff. No prior session resumed.
Only Sashimi's runtime retarget branch was changed during this task. The existing
five-fighter retargetChef path, pose() removal, casting and Tier 1 fallback were
preserved.

## Diagnosis

Inspected the construction-male GLB JSON and loaded the actual GLB and idle FBX
through Three.js GLTFLoader/FBXLoader. Both construction-male (Sashimi) and
sports-male (Taco) have 83 nodes, an 80-joint skin, and the same pelvis bind
rotation. The semantic map finds 20 motion bones, not all 80 Rocketbox joints.
The public boneCount=25 is existing gameplay instrumentation, not a physical
count of this GLB's joints.

Sashimi alone used SkeletonUtils.retargetClip with a plain bones/skeleton target.
In r160 this selects useTargetMatrix=true, skips target bind-axis correction and
writes decomposed source world transforms onto target bones while generating
clips. With a centimetre-scale Mixamo source, Bip01_Spine scale changes from
approximately (1,1,1) to (100,100,100). It also copies incompatible source
rotations. This is separate from the explicit pose() issue already fixed in the
starting tree: the plain target does not invoke the internal pose() branch.

The actual-mesh comparison in retarget-diagnosis.json shows bind bounds of
1.348 x 1.588 x 0.367 m; legacy idle bounds 133.911 x 78.414 x 167.916 m;
bind-relative idle bounds 0.556 x 1.578 x 0.764 m. The corrected path changes no
bone positions or scales during clip generation/playback in this idle probe.
The legacy result is the regression's negative control.

## Fix and initial visual gate

Removed Sashimi's prototype-only exception and use the existing retargetChef
bind-relative quaternion sampling. No asset replacement or rig rebinding.
The other five fighters execute the same function and arguments as before.

Personally opened 390-select.png and all three 390 fight pair captures:
Sashimi/Smoke, Kebab/Dessert and Taco/Ramen. All six have whole heads, torsos,
arms and legs. Sashimi no longer produces folded geometry outside its card or
combat frame. visual-errors.json is empty. These are still-frame observations,
not a claim of every frame of every clip or animation watched at speed.

## Full suite

Fresh full run with no viewport filters or inherited receipts: 390x844 PASS,
844x390 PASS, 1024x576 PASS. The complete receipt reports errors: [].
The unchanged thresholds and gates ran from scratch. The pinned local Three.js
mirror is used as documented because CDN access is unreliable here. Tests use
Chromium/ANGLE SwiftShader; phone-sized contexts emulate layout and input and
do not establish performance or stability on a physical phone.

## Independent read-only review

A fresh reviewer compared this session's runtime diff against the starting file,
read the probe and diagnosis, and opened selection plus all three 390 fight pairs.
They found no blocker: the change affects Sashimi only, all six are whole, and the
scale diagnosis is supported. They explicitly limited the idle probe to one
sample at .4 s with zeroed hip travel; it does not establish every clip/frame.

## Public ULT review completed after VM restart

The existing full-suite receipt was retained; diagnosis, fix and suite were not
rerun. Captured Taco and Ramen through public Local 2P selection and real attack
inputs at 390x844, 844x390 and 1024x576. Personally opened all six
{390,844,1024}-ult-{taco,ramen}.png images. Taco shows gold concentric rings and
an orange flame arch; Ramen shows broad red, white, blue and gold noodle ribbons.
Both fighters remain whole in all captures. Canvas-plus-FX impact captures omit
DOM HUD. Each JSON sidecar confirms the selected fighter, fireVisible=true and
feast/noodles plus letterbox. visual-exit.txt is 0 and visual-errors.json is [].
