# Round 2 finish: direct code and image review

Base: 310b2b5 plus supplied dirty tree. No runtime edits by this finisher.
Loading gate was NOT rerun; loading.log was personally read.

| Gap | Status from code and available visual evidence |
| --- | --- |
| 1 Progressive select | Complete functional change: mode buttons unlock when handlers register; model and rig jobs run independently; each model gets a selectable card before shared rigging finishes; five skeletons and progress 1/6 verified by the existing held-request receipt. Portrait framing is defective (see gap 7). |
| 2 Impact readability | Implemented: connected hits add eight short coloured rays/white core, 110ms screen flash, camera shake, hit audio, reaction and P1/P2 combo/damage owner. Normal wind stays 160ms and small. Visual reaction stills reviewed after dedicated KO run; sound has not been heard by a human in this session. |
| 3 Movement and spacing | Partial: E defaults to backward, C is a separate sidestep with touch button; public dash lasts 280ms, sidestep speed 2.6, backdash 3.5; CPU pauses approach during dash, stops below 1.65 and holds guard in 1.45–1.85 range; start spacing 2.10. Existing walking clip retained; new distance counter plays whoosh every .62, but does not add alternating foot plants or gait bobbing. Natural stepping and sustained mid-range are not established by these stills/suite. |
| 4 Attack animation | Implemented in code, visual motion acceptance incomplete: hip/chest turn envelope .32/.22 radians for five strikes, knee correction for both kicks, launcher .92s up to 1.12m/100.8 degrees with landing reset. completeAction returns to idle/block/walk. Full extension, natural turning and guard return need sequence review; a still cannot close that quality bar. |
| 5 Living idle | Partial: sinusoidal vertical bob, player .036m peak-to-peak / CPU .032m, rate 4.1 radians/sec. Existing fighting stance retained. No new weight-transfer or heel/foot articulation; all requested stance qualities are not complete. |
| 6 Sound/announcer | Implemented wiring; perceptual acceptance incomplete: default SOUND ON preference, first pointer unlock, existing fight_looped.ogg and SFX, speechSynthesis Round one/Fight/Knockout, filtered-noise crowd bed. Browser speech availability varies; this is synthetic ambience, not recorded spectators. No human listening performed. |
| 7 HUD and prototype labels | Partial: name/portrait slots, two win pips per side updated at endRound, P1/P2 ownership labels, ROUND 1 and hidden corner label replace prototype wording. Personally opened progressive-select and fight images show portrait crops of clothing rather than recognizable faces, including HUD circles; portrait requirement fails visually despite image elements being present. At 390px the retained .fighter-name span:last-child display:none rule hides the new single P1 name span (the P2 name precedes its image and survives); observed in fresh suite/slice1-390-local.png. |

Reviewed supplied images: shots/loading-progressive/390-select-progressive.png,
844-select-progressive.png, 1024-fight.png. Taco card shows torso fabric crop;
fight HUD circles show clothing. Functional progressive access is independently
proven by loading.log, not inferred from the image. New suite/KO image review
and measured results follow in FULL-BUILD-SLICE-1.md after completion.

Scope: desktop Chromium/SwiftShader emulation, not a real phone. Motion is read
from individual frames, not watched at speed; audio has not been heard here.

## Finish 3 follow-up

The two concrete gap-7 HUD failures above are repaired in this finish; see
`FINISH3-REVIEW.md` and `ko/{390,844,1024}-{select,fight}.png`. Historical
images listed above remain evidence of the earlier defects, not current HUD
acceptance. Gaps 3/4/5/6 remain partial; still images do not establish motion
or listening acceptance. Dedicated KO/timer results are recorded separately
in `ko/results.json` and FULL-BUILD-SLICE-1.md after completion.
