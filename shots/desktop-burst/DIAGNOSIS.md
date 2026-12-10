> Superseded by `../diagnosis2/REPORT.md`. The bare measurements below are retained,
> but they did not reproduce the full harness lifecycle and did not establish
> a transient host trigger. Diagnosis 2 reproduced the failure in a fresh
> 1024-only run and measured a synchronous render stall.

# Desktop burst diagnosis

Started at dirty 08e2230. Kept the verified sign/pose/reaction runtime changes
byte-for-byte. No runtime performance workaround or threshold change was needed.

## Controlled comparison

`node tests/desktop-burst-diagnosis.cjs` serves baseline main/market modules
straight from `git show 08e2230` or the dirty files via a request route, without
editing the tree. Sequential fresh Chromium 159.0.8154.6 / ANGLE Vulkan SwiftShader,
1024x576 DPR1, local Three mirror, no screenshots, screencasts, profiling or
bone inspection in the bare run. Launch flags match phone-check.cjs; each
boot has a fresh browser context/profile, while driver/OS caches may be warm.
Engine render-frame counts are used for the attribution run, not rAF counts. A/B/B/A, four bursts per boot. Source hashes,
process snapshots, /proc/loadavg, browser/GPU and every burst are in bare.json.
No concurrent browser suite ran. Idle recovery and delivery use the original
1000ms / 2000ms gates, with exactly ten inputs and starts required.

| Boot | Tree | Four delivered spans, ms |
| --- | --- | --- |
| A1 | 08e2230 | 1472.4, 1490.6, 1463.7, 1440.0 |
| B1 | dirty | 1483.0, 1501.3, 1471.4, 1485.1 |
| B2 | dirty | 1484.7, 1484.4, 1453.6, 1441.2 |
| A2 | 08e2230 | 1479.4, 1490.7, 1491.3, 1498.3 |

All 16 pass. Dirty spans fit inside essentially the same A/A spread. This
excludes an ongoing multi-second regression caused by the sign/movement code
under these conditions. Earlier unchanged dirty-tree failures were 3703.3 and
5016.8ms, dispatched in 1464/1503ms but acknowledged at 3867/5103ms: delayed
browser delivery, while game recovery remained ~393ms. The quiet reruns remove
that delay without changing gameplay or visuals. The original host/process
snapshot is unavailable, so the particular competing process / browser state
that triggered the old delivery artifact cannot be identified retroactively.

## Cost attribution (separate instrumented run)

`DIAG_PROFILE=1 node tests/desktop-burst-diagnosis.cjs`; profile.json retains raw
samples. These are attribution numbers, not acceptance timings. Measurements
wrap updateSimulation and renderer.render in routed modules only; production
files have no profiler.

| Cost | 08e2230 | Dirty |
| --- | ---: | ---: |
| Simulation median | 0.10ms | 0.10ms |
| Simulation p95 | 0.50ms | 0.60ms |
| Simulation mean | 0.288ms | 0.336ms |
| Render submission median | 6.10ms | 5.50ms |
| Render submission p95 | 56.8ms | 64.0ms |
| Draw calls / triangles | 47 / 19001 | 47 / 19001 |
| Punch tracks / keys | 58 / 1798 | 58 / 1798 |
| Cross tracks / keys | 58 / 3712 | 58 / 3712 |

Every clip has identical track/key counts between trees. Added torso/extension
mixers and hip-axis transforms execute only inside buildRig and are stopped and
uncached before play. Measured total rig build was 1117ms baseline / 613ms dirty
(single samples, not a claimed speedup). The only changed hot path is reaction
composition during a hit; the desktop lab burst has no opponent reactions.
The sign texture is baked once and still uses one plane/material. No extra
per-frame baking, sampling or hip rotations were introduced.

The incomplete first A/B log is retained transparently: two completed boots
passed, then a touch-layout precondition race stopped a later boot. The final
runner waits for the touch control to be visible; no acceptance result is
reused from that incomplete attempt.

Aggregated bare means: baseline span 1478.30ms vs dirty 1475.59ms; baseline
acknowledgment 1485.88ms vs dirty 1482.62ms. Maximum acknowledgment was
1506ms baseline / 1507ms dirty. Recovery 392.1–394.9ms baseline /
392.8–403.9ms dirty. Both trees' frame rates were software-renderer limited;
renderFps is descriptive only and is not used as a timing gate.
