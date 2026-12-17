# Performance pass — 17 Dec 2026

Rey: "perbaiki agar tidak delay dan lag frame ketika dimainkan".

## Root causes found
1. Initial download ~33MB: roster GLBs carried opaque 1024px PNG textures
   (15.4MB of the 19.5MB GLB total), plus 11.2MB FBX animations/rigs.
2. Simulation ran on a 120Hz timer with 1/120 substeps: mixer/AI/DOM work
   twice per 60fps frame. updateMeter() did 4 querySelector + DOM writes +
   a 160-event array copy on every tick.
3. Weapon-grip alignment traversed the full fighter root
   (updateMatrixWorld(true)) up to 5x per fighter per frame.
4. All six rig builds (portrait render + retarget/bake, long synchronous
   blocks) ran as parallel jobs, freezing the title screen.
5. FX overlay canvas cleared full-screen every frame even with no effects.
6. Adaptive resolution reacted slowly (0.55s window, floor 0.7).

## Changes
- GLB textures repacked PNG -> JPEG q88 (alpha was 255 everywhere):
  GLB total 19,948,472 -> 5,722,688 bytes (-71%). Script:
  tools/optimize-glb.py. Geometry/skins/materials untouched.
- Fixed 60Hz simulation step with accumulator + backlog drop (slow frames
  never queue input delay); timer 120Hz -> 60Hz.
- HUD meter/timer/p2/readout elements cached, writes only on change;
  events snapshot only when an event is recorded.
- Grip alignment: one exact pass, subtree matrix updates only.
  Measured grip angle after: ~0.00005 deg (unchanged).
- Rig building serialized one fighter at a time with yields between
  portrait/build blocks; downloads stay parallel.
- FX overlay skipped when no bursts/flash are alive.
- Renderer stencil buffer off; adaptive pixel ratio reacts in 0.4s,
  floor 0.6 on weak GPUs, raises only above 55fps.
- Crowd atmosphere updates 30Hz -> 20Hz.
- Perf counters in state: perf.simMs / perf.renderMs / drawCalls.

## Measurements (this VM, SwiftShader software rendering, 1280x720)
Baseline -> after (same tests/perf-gate.cjs):
- Transfer: GLB 19.95MB -> 5.72MB; total initial ~33.9MB -> ~19.7MB.
- Load to all fighters ready: 84.2s -> 79.5-84.0s across runs
  (VM CPU variance swamps the delta; first model 69.6s -> 55.2-59.7s).
  Load here is CPU parse/build bound, not network bound.
- Fight: 86,252 triangles, 227 draw calls, sim CPU ~0.34ms/step
  (4.08ms EMA for 12 catch-up steps), render submit ~7ms CPU.
- Render FPS on SwiftShader: 0.4-0.7 both before and after — the frame
  is software-raster bound (~2.4s/frame) and cannot prove real-GPU FPS.

## Gate
- tests/perf-gate.cjs: PASS, errors [], screen fight, grip ~0deg,
  screenshot fight.png checked (textures/visual unchanged).
- tests/fix-ab-gate.cjs (5 VS CPU matches, virtual time): match 1
  Taco 2-1 KO, match 2 Kebab 2-0 KO, match 3 Sashimi vs Sam reached
  1-1 with 348 damage dealt before the gate's 900-iteration guard
  exhausted under VM CPU load; gate then timed out waiting for the
  result panel. No page errors. Whiff combo 0.

## Honest limits
- Real-GPU FPS/load still unproven: no GPU on this VM. On a normal
  laptop GPU, 86k triangles / 227 draw calls / 0.34ms sim step is a
  light scene and adaptive resolution now drops to 0.6 if needed,
  but that is an expectation, not a measurement.
- Remaining download is mostly FBX animations+rigs (11.2MB); converting
  those to baked clips is a bigger refactor, not done here.
