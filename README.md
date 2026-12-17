# Food-Truck Fury 3D — Slice 1

A browser fighting game with six chef fighters, Ladder (five chefs in rising difficulty, then Boss Smokehouse Sam, with saved records), Vs CPU and Local 2P modes, and the Neon Night Market arena. Fighter models use individually retargeted Rocketbox chef rigs. Combat keeps the prototype's weapon slash, thrust and overhead chop, latest-press-wins input, contact-scaled hit-stop, and ULT gate at 100 synergy or a ten-hit combo.

**Play:** https://renaldirenaldi.github.io/food-truck-fury-3d/

Serve the repository as static files with `python3 -m http.server 8000`. Three.js 0.160.0 and its loaders use the pinned CDN import map. Models, animation clips, and audio use local relative URLs.

## Fighters

| Fighter | Role | ULT |
| --- | --- | --- |
| Taco Titan | Grappler | EL GRANDE FEAST |
| Ramen Ronin | Rushdown | WHIRLWIND RAMEN |
| Kebab Knight | Grill duelist | SKEWER STORM |
| Dessert Duchess | Frost patissier | SUGAR RUSH |
| Sashimi Sensei | Precision master | OMAKASE |
| Smokehouse Sam | Heavy pitmaster | PITMASTER BEATDOWN |

Each fighter has a distinct ULT movement sequence and effect treatment. In Ladder, select one fighter and advance through best-of-three matches; in Vs CPU / Local 2P, choose the rival or P2 next. Rounds end on knockout or when the 60-second timer expires.

## Controls

| Player | Keys | Action |
| --- | --- | --- |
| P1 | A / D | Move |
| P1 | J / U / I | Diagonal slash / thrust / overhead chop |
| P1 | I / O | Launch / throw |
| P1 | Space / E / Q | Jump / dash / ULT |
| P1 | K / L | Roundhouse / front kick |
| P1 | Hold S | Guard |
| P2 | Left / Right arrows | Move |
| P2 | Down arrow or hold Numpad 0 | Guard |
| P2 | 1 / 2 / 4 / 8 / . | Slash / thrust / chop / front kick / sidestep |
| P2 | Numpad 4 / 5 / 6 / 7 / 9 | Launch / throw / jump / dash / ULT |

Top-row digits 1–7 and 9 also work for P2 actions when no numpad is available. P2 movement and guard remain on the arrow keys. This desktop game supports keyboard/mouse and standard gamepads; on-screen touch controls are removed. The SOUND button turns the audio on or off.

Standard gamepad: stick/D-pad move, A/× slash, X/□ thrust, Y/△ chop, B/○ roundhouse, RB/R1 throw, LB/L1 guard, LT/L2 front kick, RT/R2 ULT, L3/D-pad up jump, R3 sidestep, View/Share backdash. Start/Options or P pauses. A/× confirms and B/○ goes back in menus; release and press a direction to move focus. A second controller controls P2 in Local 2P. Disconnecting a controller pauses the match.

## Evidence and limits

The Slice 1 verification, model casting, screenshots, and known limitations are recorded in [FULL-BUILD-SLICE-1.md](FULL-BUILD-SLICE-1.md). Asset sources and usage notes are in [ASSETS.md](ASSETS.md). The separate 2D game is unchanged.
