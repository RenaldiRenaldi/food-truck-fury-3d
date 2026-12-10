# Sign and combat movement review

Starting tree: `08e223087920fe2411243ba53274c2f9295faeb6`.
Owner's references: TEKKEN-DEEP-FIX-SIGN-TASK.md,
TEKKEN-DEEP-FIX-MOVEMENT-ADDENDUM.md and TEKKEN-DEEP-COMPARISON.md §1.
Video read as frames, not watched at speed; no audio judgement is claimed.

## Findings and fixes

- The arena builds one NEON NIGHT MARKET plane and calls fillText once.
  The visible extra glyph contour was the 18px canvas text shadow, minified
  along with the lettering. Removed that blurred glyph layer; retained the
  border, placement and single opaque text draw. Compare baseline/390-fight.png
  and final-play screenshots. Rey's video excerpt is rey-08s.png, with its
  enlarged sign crop in rey-sign-detail.png.
- The jab capture actually uses the left hand; the cross uses the right.
  The old guard pass suppressed those striking arms, while the hit effects
  named their opposite hands. Corrected the sides and aligned each captured
  extension to the unchanged impact phase. Extended the contact elbow along
  its captured path, aimed the cross toward its rival, and retained the
  opposite fist's guard. Temporary baking mixers now clamp at their endpoint
  instead of copying the opening pose into the recovery frame.
- The old added torque used each spine's local Y, which is not world-up on
  these rigs. Removed that bend-inducing pass. Strikes now use the standing
  lower body, world-up hip rotation and bounded torso correction. The dodge
  had walking legs on a deeply ducking pelvis; its pelvis now follows the
  same captured walk as its legs. This removes the sit-like squat.
- Repeated reactions no longer capture the already-reacting spine as their
  next base. They add to the mixer-sampled pose and expire back to that pose.
  The known-bad control accumulates 0.78 radians per replacement; the new
  repeated-hit drift is zero. Launcher root lift and horizontal rotation are
  unchanged and checked separately in reaction-recovery.json.
- Existing captured idle breathing/weight shift and alternating walking
  steps are retained, not replaced with procedural legs. Sampled idle head
  excursion is 9.27cm Taco / 9.25cm Ramen over its 3.267s take. The every-frame
  idle/walk/block/dash sheets show an upright posture and raised guard.

## Frame review

Read every authored frame (30Hz) of idle, walk, block, dash, jab, cross,
launcher and hit on Taco and Ramen in the production rig builder. The strike
clips were recaptured after the endpoint correction. All frames are arranged
in review-sheets/*-every-frame.jpg; raw 360x450 PNGs remain locally in frames/.
These are offline rig diagnostics, separate from the public-menu emulator
play at 390x844, 844x390 and 1024x576. They do not modify the shipped game's
clock or state. Review covered the low dodge, extension, shoulder rotation,
other fist, recovery, and Ramen's posture against §1 of the supplied comparison.

The symptom audit samples 1,488 poses on six actual meshes. It rejects the
known-bad baseline (deep squat, >30° torso lean, suppressed contact arms) and
passes the final poses without changing its limits. The numerical guard check
is paired with visual sheets; a legal joint angle alone was not accepted as
proof (the first cross still aimed toward the camera and was corrected).

## Evidence scope

Desktop Chromium with SwiftShader, touch emulation at the two phone sizes,
DPR 1. This is emulator evidence, not a new real-phone pass. Public input logs
are final-play/*-movement.json. Screenshots are separated from the clean timer
phase; image readback is not included in the timer measurement. Timer and CPU
measurements are reported from final-play/results.json after completion.

The original phone-check.cjs suite and all its thresholds remain unchanged.
No OpenGame deployment/submission, sleep tool or Tier 1 fallback deletion.
