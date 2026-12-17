# Asset credits and usage

These are the owner-supplied files for this prototype. Originals are copied byte for byte; the 2D game's files are not edited.

- **Night Market Cook** — https://1designtool.com/3d/models/night-market-cook. Supplied GLB with a 25-bone Mixamo-compatible skeleton and ten skins. The supplied sourcing notes identify the 1DesignTool 3D library license, free for commercial use in a game. This is not a blanket CC0 grant; no standalone asset resale is offered here. The ladle remains in the file but is hidden during barehanded combat.
- **Slice 1 Tier 1 fighters** — Taco Titan (`1dt-kitchen-home-cook.glb`), Ramen Ronin (`1dt-arcade-champion.glb`), Kebab Knight (`1dt-film-studio-stunt-performer.glb`), Dessert Duchess (`1dt-day-of-the-dead-baker.glb`) and Smokehouse Sam (`1dt-cossack-dancer.glb`) are from the 1DesignTool Mixamo-native model library at https://1designtool.com/3d/models/. They use the same 25-bone Mixamo skeleton family as Night Market Cook. The supplied research notes identify the library license as free for commercial game use and prohibit standalone raw-asset redistribution or resale. The Cossack sword mesh and outline islands were removed from Sam's GLB before import.
- **Chef dressing** — simple toque, apron and accent details are generated in `src/wardrobe.js` from the character skeleton; they are authored game geometry, not source assets.
- **Mocap animations** — Adobe Mixamo, https://www.mixamo.com/. Sixteen supplied FBX files, without skin, at 30 FPS, baked into `assets/animations.bin` (571KB, `tools/bake-animations.mjs`) so the game downloads no FBX. Mixamo animations are royalty-free for game projects, not CC0. Used here as part of the playable prototype.
- **Battle music** — “Fast fight / battle music (looped)”, Ville Nousiainen / xcvgsystems.com. https://opengameart.org/content/fast-fight-battle-music-looped. CC0 1.0. File: `assets/audio/fight_looped.ogg`.
- **Combat sound effects** — SpritePilot Combat pack. https://spritepilot.com/free-game-assets/sound-effects/combat. CC0 1.0. Files: punch, kick, shield-block body-fall and sword-swing. The supplied license is included beside the OGG files.
- **Three.js** — 0.160.0, MIT. https://github.com/mrdoob/three.js/blob/r160/LICENSE. Loaded from pinned jsDelivr import-map URLs; no build or local npm installation is required to play.

The simple arena geometry, UI and controller are authored for this prototype. No Tekken, SNK, or other reference-game media is included. Reference thumbnails informed framing only.

- `assets/title-rain-market.webp`: Rey-provided final approved title artwork, reference 64239bbe (13 Dec); used for rainy street, crown/toque/laurel emblem and golden title. Buttons are interactive HTML overlays.
