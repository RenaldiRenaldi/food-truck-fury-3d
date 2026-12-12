# Ronde B — living night market

Baseline: `082d7c4` (accepted Ronde A). Scope: crowd, stall life, senja/hujan/festival lighting, sign-safe HUD, whole-pair winner framing. Ronde C is out of scope.

Runtime changes:
- 27 simple market people: rear spectators and side spectators, including two stall attendants. Idle sway becomes raised-arm bouncing after unblocked heavy hits; KO gets a longer reaction. Instanced bodies, heads, hair, arms and side trouser legs add no shadow maps or lights.
- Stall attendants serve at the windows; steam rises above the counters and existing bulbs/lanterns pulse gently.
- Title controls choose SENJA, HUJAN or FESTIVAL. Hujan adds rain and cooler lighting/wetter floor; all moods reuse the existing light set.
- Accepted Ronde A HUD rail and result framing retained. Finish camera now pulls back rather than pushing in. Fighter motion, wardrobe/tool clearance and original suite thresholds unchanged.

Verification in progress. Local diagnostic captures under `local/` establish desktop title, crowd, compact spark and natural KO with both fighters in frame. They predate the final attendant visibility/side-leg correction and are not final hosted evidence. The delayed diagnostic screenshot missed the brief cheering interval; final harness retains four rendered canvas frames tied to reaction state as well as full DOM screenshots.

Required before completion: original suite 3/3, hosted review at 1024×576 / 390×844 / 844×390, natural KO, browser-loaded source hashes, Pages byte receipt. No OpenGame deploy/submit. No edits to the 2D repository or shots/video-analysis-20261211/.
