# Fresh Tier 2 verification — stopped at visual gate

Started from the uncommitted tree at HEAD 26bf1ff94dfb38446974520196d8fd9525984d85; no previous session resumed.

## Timeout diagnosis

Initial curl to 127.0.0.1:8013 failed: connection refused, with no local server running. Started a Python static server for this checkout. A fresh Chromium/ANGLE SwiftShader browser then failed all five remote Three.js imports with net::ERR_TUNNEL_CONNECTION_FAILED (direct-cdn.log). Game module initialization therefore could not complete on that path; that failed-import probe was stopped rather than waiting for a predictable timeout.

Using the documented suite mirror of the identical pinned Three.js 0.160.0 package, DOMContentLoaded took 1.833 s and loaded=true was observed at 31.228 s including browser startup. All six rigs reported ready by 16.237 s. There were zero console errors, page errors, request failures or HTTP errors; FBX import warnings are retained in diagnosis.json. No load-timeout regression from removal of pose() was reproduced. The exact earlier session timeout cannot be attributed retrospectively from this fresh run. No timeout or suite threshold was changed.

## Screenshot review

Personally opened 390-select.png, 390-fight.png and tier1-390-fight-control.png at full size. The fresh fight shows complete Taco and Ramen bodies, heads, arms and legs. The fresh six-card selection still shows Sashimi Sensei as large warped/folded geometry, not a complete human. Thus removal of the two explicit pose() calls is insufficient to satisfy the six-human visual gate. No claim is made that the other four fighters pass every animation.

## Required stop

Stopped at task step 2 because visuals remain broken. Fresh suite results: 390x844 NOT RUN (visual gate failed); 844x390 NOT RUN; 1024x576 NOT RUN. Earlier receipts are not fresh verification. No commit, push, Pages byte verification, OpenGame deployment or submission performed. FULL-BUILD-SLICE-1.md remains the existing Tier 1 release report.

Recommendation: keep the verified Tier 1 release live. Diagnose Sashimi's separate SkeletonUtils.retargetClip path and Rocketbox bind transforms in a bounded follow-up; the other five fighters use retargetChef. This path difference is a lead, not a proven root cause. Do not publish Tier 2 until all six figures pass visual review and the unchanged suite passes 3/3 with zero errors.
