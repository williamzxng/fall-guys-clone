# Bean Bash

A colorful, original 3D browser obstacle-course battle royale. One human plays against 59 locally simulated bots. No backend, account, API keys, or game server required.

## Run locally

Requires Node.js 22 or newer.

```sh
npm install
npm run build
npm run dev
```

Open http://127.0.0.1:5173. The preview serves `dist/`; run `npm run build` and refresh after source edits. Stop the server with Ctrl+C.

## Play

The lobby focuses on your bean and Play. Open Customize to use the Color, Pattern, and Headwear tabs: 16 palettes, custom body/accent colors, 13 patterns, and 12 headwear choices (including no hat). Bots use the same wardrobe. Looks, name, and audio/graphics settings are saved in browser local storage.

| Input | Action |
| --- | --- |
| WASD / arrows | Move relative to the camera; your bean turns automatically |
| V | Toggle camera-directed auto-run; W/S cancels |
| Space | Jump |
| Left click / E / Ctrl | Dive |
| Shift / right mouse | Briefly grab a nearby bean |
| Mouse movement | Free 360° camera orbit, with vertical look |
| Scroll wheel | Zoom camera |
| Q / R | Optional camera rotation keys |
| F | Recenter the camera behind your bean |
| Escape | Open/close game menu |

1. **Jellybean Junction:** 60 → 30. Rotating sweepers, bounce bumpers, three gaps, a moving shuttle, checkpoints, and a finish line. First 30 finishers advance. At 120 seconds, unfilled places go to the furthest progress.
2. **Lollipop Loop:** 30 → 15. Two counter-rotating beams, a shrinking arena, and a periodically missing floor wedge. At 100 seconds, a tie is resolved by proximity to the center.
3. **Honeycomb Heights:** 15 → 1. Three layers of hex tiles crumble when stepped on. Upper layers eventually collapse to prevent stalemates. At 150 seconds, the highest surviving bean wins, then nearest the center.

Movement follows the visible camera: W runs toward its view direction; A/S/D move relative to that view. Old saved tank preferences are ignored. A stationary dive follows the current camera; a moving dive follows movement. V toggles auto-run, W/S cancels it, and opening a dialog or menu stops it. Mouse right looks right; mouse down looks down. F recenters behind the bean.

Mouse capture is requested when starting/resuming a round; Escape releases it and opens the live game menu. If an embedded browser rejects pointer lock, mouse movement still rotates the camera without holding a button, and moving to the left/right edge keeps rotating indefinitely. Q/R remain available. Full mouse capture works in browsers that permit the Pointer Lock API.

Eliminated players can spectate the rest of the show, change the followed bean, or restart. Qualified players spectate until the next round. Opening the menu or switching focus disables your controls, but does not pause the simulation. Browser background throttling may reduce simulation speed in an inactive tab.

The race includes connected ramps rising from 0 to 11 world units, elevated gap crossings, launch pads, moving wrecking balls, and checkpoint respawns at the correct height. Survival has a flat circular floor, one central hub, clear low/high beam heights, and evenly spaced circular spawns. The final retains three collapsing layers. Racing lanes are 26–30 units wide, with beans at 68% of their original size and matching smaller collision radii. The camera starts closer (11.2 units), slightly lower, and frames the player below center. Yellow guard rails, lime hills, rounded trees, pink snow-capped mountains and puffy clouds frame the courses. A gradient sky, atmospheric distance haze, textured racing surfaces, moving foliage and stronger soft directional lighting add depth. A compact tournament path and race progress bar accompany the candy-colored HUD. A white/pink YOU arrow tracks the player; a gray silhouette appears when another bean or scenery hides them.

Original synthesized music has a 16-bar arrangement with syncopated bass, marimba hooks, brass-like chord stabs, shakers, drum fills and whistle accents. It shifts from 128 BPM in the lobby to 144 in play and 154 in the final. A compressor controls combined sound peaks. Beans have pitch-varied, nonverbal synthesized squeaks for running, jumping, diving and impacts, with quieter nearby voices and a separate voice toggle. The soundtrack ducks while the live menu is open. Separate sound effects cover steps, jumps, landings, dives, impacts, launch pads, tile cracks, checkpoints, respawns, countdowns, and results. Nearby bots add quieter effects. Sound/voice/music toggles, music volume, mouse sensitivity, and graphics quality are available in Settings.

## Implementation

- `src/simulation.mjs`: deterministic fixed-step physics, course collision, bot steering, eliminations, and round progression. Rendering-independent, using the same physics for all 60 participants.
- `src/main.mjs`: Three.js rendering, procedural models and textures, camera, input, UI, audio, and persistence.
- `src/characters.mjs`: primitive capsule/sphere rig with shoulder and hip pivots, moving arms/legs, toon-shaded patterned skins, subtle body outlines, blinking eyes, fuller silhouettes, matching body-colored feet, head-attached hats, and smoothed elastic landing poses. No external model files or Blender required.
- `src/scenery.mjs`: ramps rendered from the shared collision profile and animated course scenery.
- `src/audio.mjs`: gesture-unlocked Web Audio effects and original party music sequencer.
- `src/controls.mjs`: camera-relative movement, conventional mouse-look, spherical orbit, and browser-panel edge-turning fallback.
- `src/style.css`, `src/index.html`: responsive lobby, creator, HUD, dialogs, and course previews.
- `scripts/build.mjs`: copies static source and pinned Three.js modules into `dist/`.
- `scripts/serve.mjs`: local preview server bound to loopback.
- `tests/match.test.mjs`: full show progression, real finish-line qualification, idle-player elimination/spectating continuity, movement/cooldowns, elevated respawns, gap jumping, tile collapse, ramp ascent/descent, launch pads, full camera orbit, mouse direction, camera-directed movement and dives, timeout qualification caps, and scaled collision spacing.

```sh
npm test
```

The static `dist/` directory can be hosted on any static web host. Three.js is bundled locally; fonts are requested from Google Fonts with system fallbacks. Art, textures, models, and synthesized audio are generated by the game. Three.js license is included at `dist/vendor/THREE-LICENSE.txt`.

## Demo boundaries

Desktop keyboard and mouse with WebGL are required for gameplay; menus adapt to smaller screens. Physics uses soft capsule-style body separation and arcade knockback rather than full skeletal ragdolls. Bots choose race lanes based on crowding and obstacles, predict sweeper crossings, plan safer survival routes and final-tile exits, and have varied reactions and occasional hesitation. Their running speeds do not exceed the player’s. They are locally simulated opponents, not online players. High graphics uses shadows and up to 1.5× pixel density; Performance mode disables shadows and uses 1× density.

The race uses separated candy-carnival zones, sweepers on level platforms, swing supports beyond the lane edges and stage-width checkpoint markings. Lollipop Loop removes intersecting center ramps and duplicate hubs. Honeycomb Heights uses three amber terraces and honey lanterns. The 60 → 30 → 15 → 1 elimination format is unchanged.
