# Ronde A gate-fix round 3

Baseline: `f491a1a`. Scope: the five remaining parent desktop failures only. Round-2 passes remain regression constraints.

Implementation:
- Neutral ankle/toe orientation now also runs during launched, slam and KO transitions; it preserves the airborne/root trajectory rather than grounding a launched body.
- Held block crosses the forearms in front of the chest and carries a larger continuous BLOCK label and shield until release.
- Contact bursts have twelve bright rays and a white core, with a pixel-size floor. The 0.65s effect age advances by at most 0.08s per rendered frame, so a slow render cannot consume it immediately. Decorative KO particles retain the small treatment instead of multiplying the new contact burst twelve times. Combat clocks are unchanged.
- Taco's wok and Sam's cleavers use an additional screen-plane head-silhouette exclusion in both facings. Palm sockets stay fixed; wrist articulation carries the tool clear of the chin, cheek and cap.

Local verification complete; hosted screenshot acceptance and publication receipts remain pending.
- Six-chef rig audit PASS, 1,860 poses over 13 clips, fixed sockets, full tool-vertex floor/head checks; floating/detached negative controls rejected. Minimum tool floor 0.018853m; normalized head clearance 1.11354. `rig-scope-proof.json` proves the audited rig section is identical after the later decorative-KO-effect adjustment.
- Local desktop fresh block, contact burst, both Taco facings, both Sam facings and launched feet opened personally. Initial stale compositor capture rejected; capture harness now waits for fresh animation and compositor frames. Early local captures are diagnostic, not final live acceptance.
- Original suite PASS 3/3 in one uninterrupted run, exit 0: 390×844, 844×390, 1024×576. All six ten-tap cases start 10/10 attacks; arrival 1399.7–1486.3ms, recovery 392.2–433.5ms. Thresholds unchanged: arrival 2000ms, recovery 1000ms. Zero errors. Suite script and stylesheet byte-identical to baseline.
- Final hosted screenshots, natural KO and Pages byte verification pending.

No OpenGame deployment/submission. No 2D repository or shots/video-analysis-20261211/ changes. Stop after the final push and publication receipts.
