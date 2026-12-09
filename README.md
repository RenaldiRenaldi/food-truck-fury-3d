# Food-Truck Fury — 3D prototype

One Night Market Cook, one simple market arena, sixteen retargeted Mixamo mocap clips, and recorded CC0 audio. This is an animation-pipeline test for review, not the full fighting game.

**Play:** https://renaldirenaldi.github.io/food-truck-fury-3d/

Serve this directory as static files, for example `python3 -m http.server 8000`. No build step. Three.js 0.160.0 and its loaders are fetched through the pinned CDN import map. All model, animation, and audio files use relative local URLs.

| Control | Action |
| --- | --- |
| A / D or left / right arrows | Walk |
| J | Jab |
| U / I / O | Cross / launch / throw |
| Space / E / Q | Jump / dash / ULT (requires full synergy or combo 10) |
| K | Roundhouse kick |
| L | Front snap kick |
| Hold S | Guard; a simulated guard impact confirms the block sound |
| T | Taunt |
| R | Knockout demonstration, hold fallen pose, reset to idle |
| V | Victory |
| H | Hit reaction demonstration |
| Sound button | Mute / unmute |

Ordinary attack presses restart instantly without a queue. ULT runs a four-clip Inferno combination with fire, steam, golden light and embers; input locks only during that cinematic. Audio unlocks with the first control press. Touch buttons provide movement and all nine actions: JAB, CROSS, LAUNCH, THROW, JUMP, KICK (roundhouse), BLOCK, DASH, ULT. The second health bar and timer are demonstration UI; there is one character and no opponent, match logic or hit detection.

See [PROTOTYPE-3D.md](PROTOTYPE-3D.md) for the verification record and limitations, and [ASSETS.md](ASSETS.md) for asset provenance. The existing 2D game is separate and unchanged.
