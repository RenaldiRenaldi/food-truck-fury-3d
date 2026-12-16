# Food-Truck Fury gate verdict — 2026-12-16

Checklist written before screenshots (per game_visual_gate_checklist skill).
Baseline known-fail shots: shots/hands-hats-20261215/*-full.png.
Refs opened individually: Sam, Taco, Ramen, Kebab, Dessert, Sashimi
(hats in refs overridden — removed on all chefs).
Second pass done: zoomed whole body (idle/action full) + hands crops.

## Per chef (idle + action, hat removed, upright humanly holdable)
- Sam (smoke): PASS clothing/body/face/legs — smoke-idle-full.png.
  PASS 2 wide cleavers upright, flat to camera, grip both hands idle+action
  — smoke-idle-hands.png, smoke-action-full.png. Left blade pale in review
  light (lighting, not geometry).
- Taco: PASS clothing/body/face/legs — taco-idle-full.png.
  PASS spatula only, visible steel slotted head, grip idle+action, guard
  fist closed — taco-idle-hands.png, taco-action-full.png.
- Ramen: PASS clothing/body/face, trousers to shoes (not capri)
  — ramen-idle-full.png. PASS long ladle, modest round bowl, grip
  idle+action, guard fist closed — ramen-idle-hands.png.
- Kebab: PASS clothing/body/face/legs — kebab-idle-full.png.
  PASS one-hand upright skewer, 4 meat cubes, hand visible below cubes,
  grip idle+action, guard fist closed — kebab-idle-hands.png.
  FAIL vest pouch geometry still visible on torso (slate, same colour as
  jacket; source body-mesh geometry, not removable paint).
- Dessert: PASS clothing/body/legs, brown shoes (not pink), bare closed
  fists idle+action, fist at waist not face — dessert-idle-full.png,
  dessert-idle-hands.png. Hair cap+bun natural-ish; FAIL fringe/face
  partly shadowed in review light.
- Sashimi: PASS clothing/body/face/legs, clean waist apron
  — sashimi-idle-full.png. PASS yanagiba wide blade flat to camera, grip
  idle+action, guard fist closed — sashimi-idle-hands.png.

## Hands (all) — PLAIN FIST, Rey 16 Dec (no finger detail)
- Clean closed fist mass, handle through fist, subtle merged thumb,
  wrist straight (audit wrist angle <=20deg), both fists same world
  scale 0.95 (Dessert 0.88), guard fist closed plain
  — *-idle-hands.png, *-action-hands.png.

## Legs / shoes
- PASS long trousers to shoe on all chefs, not skin, knee gap closed
  (overlap tubes + joint sphere + source-leg discard).
- FAIL small sole heel/toe protrusion still visible in zoom on some chefs
  (attached, no detached spike plate as before).

## Scene / menu / effects
- PASS fight desktop 1024 clouds + mountain peak — fight-1024.png,
  fight-sky-crop.png. PASS no mesh shadows, legs not black.
- PASS ULT origin at hand/body, weapon-trail, fireVisible=false
  — ult-1024.png, ult-report.json (lab mode; round timer expires under
  SwiftShader before a real match charges synergy).
- PASS menu PLAY/OPTIONS/QUIT, all visible words English — menu-1024.png.
- PASS motion: idle + cross action per chef; fight-1024.png vs
  fight-1024-b.png two frames.

## Tests
- simplify-audit: AUDIT PASS (assertions updated to Rey 16 Dec settled
  spec: upright skewer 4 cubes, wide diagonal yanagiba, rear cleaver
  diagonal, PLAIN FIST zero finger detail + merged thumb).
- phone-check: PASS 390 (558s), PASS 844 (754s), PASS 1024 (1048s, plain-fist code; first run hit the 1800s harness timeout during 1024, resumed 1024 only and passed).

## Gate result
FAIL (honest): Kebab vest pouches, sole protrusion in zoom, Dessert
fringe shadow. All named known fails from
2026-12-15 (thin cleavers, invisible spatula, open flat guard hands,
detached spiked soles, knee gaps, Dessert helmet hair/pink feet/fist at
face, Ramen huge bowl/capri, Kebab hidden hand, Sashimi thin blade) are
fixed in the shots above. No submit/deploy.
