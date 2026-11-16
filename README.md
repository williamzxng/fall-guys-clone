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

The lobby uses a violet/lavender studio backdrop with sweeping bands, a large pink/yellow Bean Bash logo and Play on the left, your bean on a lavender podium in the center, and an always-open ivory wardrobe on the right. Color, Pattern, and Hats tabs offer 16 palettes, custom body/accent colors, 13 patterns, and 10 chunky accessories plus bare head. Bots use the same wardrobe. Looks, name, and audio/graphics settings are saved in browser local storage.

| Input | Action |
| --- | --- |
| WASD / arrows | Move relative to the camera; your bean turns automatically |
| V | Toggle camera-directed auto-run; W/S cancels |
| Space | Jump |
| Left click / E / Ctrl | Dive |
| Walk into a block | Push one of four large blocks along its guide lane until it docks against the wall |
| Shift / right mouse | Brace against a push block or grab a nearby bean |
| Jump toward an edge | Automatically mantle a reachable ledge in 0.34 seconds |
| Mouse movement | Free 360° camera orbit, with vertical look |
| Scroll wheel | Zoom camera |
| Q / R | Optional camera rotation keys |
| F | Recenter the camera behind your bean |
| Escape | Open/close game menu |

1. **Jellybean Junction:** 60 → 30. Rotating sweepers, bounce bumpers, four gaps, a moving shuttle, three breakaway-door rows, a full-width wall with four indestructible push blocks, a 20-unit summit, a 13-unit jump down, checkpoints, and a finish line. Push one block to the wall, jump onto it, then mantle the wall. Bots push and climb through the same physical rules. The player starts behind fifty rivals. First 30 finishers advance; at 120 seconds, unfilled places go to the furthest progress.
2. **Lollipop Loop:** 30 → 15. A candy carousel with accelerating counter-rotating beams, four staggered pop-up marshmallows, and a gradually shrinking dance floor. Pop-up collars warn 1.25 seconds before rising. Floor slices warn 1.8 seconds before falling, beginning at 14 seconds. A 65-second fallback resolves ties; seeded checks finish naturally around 26–27 seconds.
3. **Honeycomb Heights:** 15 → 1. Each finalist hops down from an individual floating pad into three honey-garden terraces. Purple spring tiles bounce, peach lightning tiles crumble faster, and mint cushions last longer. Outer rings begin a warned, gradual collapse before inner tiles to prevent stalemates. At 150 seconds, the highest surviving bean wins, then nearest the center. Seeded checks finish naturally in approximately 25–30 seconds.

Movement follows the visible camera: W runs toward its view direction; A/S/D move relative to that view. Old saved tank preferences are ignored. A stationary dive follows the current camera; a moving dive follows movement. V toggles auto-run, W/S cancels it, and opening a dialog or menu stops it. Mouse right looks right; mouse down looks down. F recenters behind the bean.

Mouse capture is requested when starting/resuming a round; Escape releases it and opens the live game menu. If an embedded browser rejects pointer lock, mouse movement still rotates the camera without holding a button, and moving to the left/right edge keeps rotating indefinitely. Q/R remain available. Full mouse capture works in browsers that permit the Pointer Lock API.

Eliminated players can spectate the rest of the show, change the followed bean, or restart. Race finishers disappear in a short colored puff and expanding ring. The player sees a 0.95-second qualification stamp and hears a fanfare while the camera immediately follows an active racer, without a freeze pose or finish-line close-up. Opening the menu or switching focus disables your controls, but does not pause the simulation. Browser background throttling may reduce simulation speed in an inactive tab.

The race includes connected ramps rising from 0 to 20 world units across a 212-unit race, elevated gap crossings, launch pads, moving wrecking balls, and checkpoint respawns at the correct height. Survival has a flat circular floor, one central hub, clear low/high beam heights, and evenly spaced circular spawns. The final retains three collapsing layers. Racing lanes are 26–30 units wide, with beans at 68% of their original size and matching smaller collision radii. The camera starts closer (11.2 units), slightly lower, and frames the player below center. Yellow guard rails, lime hills, rounded trees, pink snow-capped mountains and puffy clouds frame the courses. A gradient sky, atmospheric distance haze, textured racing surfaces, moving foliage and soft directional lighting add depth. A minimal round badge and qualification counter accompany the candy-colored HUD. A white/pink arrow tracks the player; a gray silhouette appears when another bean or scenery hides them.

The original soundtrack now uses 19 real CC0 instrument recordings in a 48-bar arrangement: marimba themes, trumpet answers, harp and pizzicato-string harmony, upright bass, bass drum, snare, rim, shaker and bongos. Intro, alternating lead sections, a quieter bridge, lifted reprise and drum fills play with room reverb. The sample bank is about 2.43 MB and loads asynchronously after interaction, with a soft piano fallback. Source details and license are in `src/audio-assets/CREDITS.md`. Bean voices remain smooth, high-pitched synthesized reactions. Effects, voices and music have independent controls, with listener-relative nearby effects and player priority. Settings shows when the recorded soundtrack has loaded.

Platforms and props use rounded boxes, beveled cylinders and softly extruded shapes. Striped inflatable sweepers, stitched edges, air valves, rounded bumpers, windmills, candy arches and icing-capped hills add detail. A stronger directional sun, reduced ambient fill and crisp cast shadows add depth. Bumpers and bars respond with damped spring deformation, and hard landings cause a small physical rebound. Beans have circular capsule cross-sections, smoothed gait and turning, springy landings, fitted mouth-free and blush-free faces, independent blinking and closed eyes on impact.

Honeycomb tiles retain their full footprint during the 1.05-second warning. They brighten and wobble, then lose collision at release and fall under visual gravity with a tumble and fade. Upper decks remain visible; only tiles directly between camera and bean become translucent. The camera no longer jumps up to an overhead deck, and separate raised starting pads keep all 15 finalists off the live floor until the countdown ends.

Every round opens with a rendered track postcard, its name and objective, and a skippable 8.5-second fly-through that settles behind the starting bean. Reduced-motion preference skips camera flight. Four large blocks slide along guide lanes and dock against the wall; bots push them and choose less crowded completed routes.

## Implementation

- `src/simulation.mjs`: deterministic fixed-step physics, course collision, bot steering, eliminations, and round progression. Rendering-independent, using the same physics for all 60 participants.
- `src/main.mjs`: Three.js rendering, procedural models and textures, camera, input, UI, audio, and persistence.
- `src/characters.mjs`: capsule/sphere rig with shoulder and hip pivots, expressive faces, soft matte patterned skins, matching feet and attached accessories. No external model files or Blender required.
- `src/soft-shapes.mjs`: reusable rounded-box and cylinder shapes, beveled honeycomb tiles and floor slices.
- `src/mantle.mjs`: bounded ledge reach, short smooth pull-up, and support-loss cancellation.
- `src/course-shots.mjs`: deterministic cinematic camera paths.
- `src/motion.mjs`: smooth warning, tumbling debris and fade curves shared by collapsing platforms.
- `src/sunshine.mjs`: subtle bloom, saturation grading, tone mapping and antialiasing, with a lower-cost graphics option.
- `src/foam.mjs`: cached padded materials with shared microtexture maps.
- `src/race-toys.mjs`, `src/race-props.mjs`: door rules, guided push blocks, builder AI and animated props.
- `src/checkerboard.mjs`: sharp geometric checkered signs without text textures.
- `src/scenery.mjs`: ramps rendered from the shared collision profile and animated course scenery.
- `src/audio.mjs`: gesture-unlocked Web Audio effects and original party music sequencer.
- `src/controls.mjs`: camera-relative movement, conventional mouse-look, spherical orbit, and browser-panel edge-turning fallback.
- `src/bot-style.mjs`: persistent seeded preferences for spacing, passing side, reaction time and route offsets.
- `src/lobby-backdrop.mjs`, `src/lobby.css`: the purple studio backdrop and concept-inspired menu presentation.
- `src/style.css`, `src/index.html`: responsive lobby, creator, HUD, dialogs, and course previews.
- `scripts/build.mjs`: copies static source and pinned Three.js modules into `dist/`.
- `scripts/serve.mjs`: local preview server bound to loopback.
- `tests/match.test.mjs`: 35 gameplay checks covering full show progression, camera-relative controls, qualification caps, obstacle clearance, permanent floor warnings, faster survival, continuous collapse motion and physical landing bounces.
- `tests/bot-movement.test.mjs`: three behavior checks for route variety, passing before collision, and seeded reproducibility.

```sh
npm test
```

The static `dist/` directory can be hosted on any static web host. Three.js and the Outfit variable font are bundled locally, so the menu does not rely on an external font request. Art, textures, models, and synthesized audio are generated by the game. Licenses are included at `dist/vendor/THREE-LICENSE.txt` and `dist/fonts/OFL.txt`.

## Demo boundaries

Desktop keyboard and mouse with WebGL are required for gameplay; menus adapt to smaller screens. Physics uses soft capsule-style body separation and arcade knockback, full-body procedural tumbling, flailing limbs and a damped recovery wobble rather than full skeletal ragdolls. Bots choose race lanes based on crowding and obstacles, predict sweeper crossings, plan safer survival routes and final-tile exits, and have varied reactions and occasional hesitation. Their running speeds do not exceed the player’s. They are locally simulated opponents, not online players. High graphics uses shadows, up to 4-sample offscreen antialiasing where supported, and up to 2× pixel density with a pixel budget; Performance mode disables shadows and bloom and uses 1× density.

The race uses separated candy-carnival zones, sweepers on level platforms, swing supports beyond the lane edges and stage-width checkpoint markings. Lollipop Loop removes intersecting center ramps and duplicate hubs. Honeycomb Heights uses three colorful terraces and honey lanterns. The 60 → 30 → 15 → 1 elimination format is unchanged.

## Music direction

Reference research used the [official Fall Guys soundtrack](https://jukiokallio.bandcamp.com/album/fall-guys-original-soundtrack) and the [composers’ interview](https://daily.bandcamp.com/features/jukio-kallio-daniel-hagstrom-fall-guys-soundtrack-interview) for broad energy and instrumentation. Bean Bash uses its own synthesized melodies, arrangement and voices, with no sampled recordings.

## Sunny tumble update

Victory now clears the course completely and builds a dedicated podium scene with the winning bean, a dance loop and lightweight fluttering paper confetti. Replay and returning to the creator both rebuild cleanly. Hero patterns render at 2048 pixels and bots at 512, with mipmaps and capped anisotropy. Fitted face patches and more separated accessory surfaces remove overlapping shells. Voices use smooth high-pitched sine glides and gentle vibrato.

Lighting follows the official [Three.js post-processing manual](https://threejs.org/manual/en/post-processing.html) and [color-management guidance](https://threejs.org/manual/en/color-management.html): warm directional sun, cool fill, restrained bloom, mild saturation grading, and a single OutputPass for tone mapping and sRGB conversion.

## Padded playground update

The race is 25% shorter. Three seeded door rows each contain two breakable routes; wrong doors stay firm and reveal a cross, while real doors fold away. Bots explore unknown panels and follow discovered openings. Four large grounded push blocks replace the old carry/stack system. Blocks dock at a wall spanning the full supported track width. Standing riders move with a block, mantles follow moving support, and crowd separation rechecks solid props to prevent clipping. Nearby hints explain pushing and climbing.

Bean contacts now exchange equal momentum, compress briefly, and create small hops or quick tumbles. Body-contact control lock is at most 0.18 seconds, with a cooldown against repeated stun; obstacle hits release steering after 0.3 seconds. Ramp collision checks movement relative to the surface so a dive cannot tunnel into a slope while still travelling upward. Regression checks cover ramp starts, middles and joins at 30/60/120 updates per second.

Surfaces share subtle stitched bump/roughness maps and rounded padded edges. Color zones, frosted mountains, fuller clouds and batched plants surround the course. Impact rings, dust puffs, falling panels and soft block landing squashes add feedback. Pointer-lock fallback waits for actual mouse movement before edge turning, preventing automatic rotation during keyboard-only play.

## Toy-fair polish

Body, accessory and padded surface materials use restrained clearcoat and sheen with a broad neutral reflection environment, following [Three.js physical material guidance](https://threejs.org/docs/pages/MeshPhysicalMaterial.html). Chunky hat shells sit on the head with small damped movement. Animated carousels and pinwheels frame survival; honey hives, floating flower gardens, and plush bees frame the finale. Decorative scenery stays beyond the playable arena.

## Sunny shadows and quick finishes

The main light uses a focused 2048-pixel shadow map with near-full shadow strength. Opaque course props cast shadows; the closest eight beans use detailed accessory shadows and other nearby beans use body-only shadows to limit rendering cost. Ambient fill no longer washes out shading. High graphics enables these shadows; Performance remains the lower-cost option.

The push-wall platform has one continuous top surface, removing the coplanar lid that caused horizontal flicker. The cap has a fitted crown, shorter curved bill, finer seams and smaller badge. Decorative spectator stands and beans are removed. Start gates use simple geometric trim and the finish uses a crisp checkered banner and floor strip, without pixelated lettering.

For local visual QA only, `?preview-round=2` or `?preview-round=3` selects that round when Play is pressed. `?preview-at=blocks` and `?preview-at=finish` place the player at those race sections. These switches work exclusively on loopback hostnames and have no effect on the published site.

## Individual runner styles

Bots choose continuous routes instead of seven fixed lanes. Persistent preferences control passing side, personal space, small door and block approach offsets, pace and decision timing. Crowded door openings affect route selection, and runners anticipate slower beans before contact. Steering changes blend smoothly; brief hesitation is limited to safe stretches. The survival round varies orbit radius and direction with occasional short holds on safe floor. Finalists prefer different paths and aim at small offsets within honeycomb tiles. All bots retain the same collision, gravity and climbing rules and never run faster than the player.

## Crisp carnival update

The menu and podium render at a minimum target of 1.5x pixel density on ordinary desktop screens, with a 9-million-pixel cap; gameplay targets 1.25x with a 6.5-million-pixel cap. Very large displays retain at least native resolution. Two- or four-sample antialiasing applies to the actual post-processing buffers, reducing the sample count on larger render targets to contain memory use; Performance mode uses FXAA at 1x. The studio backdrop is 4096 x 2304 and hero pattern maps are 2048 x 2048.

Fitted open accessory shells, curvature-following seams and a wrapped cap bill avoid slicing through the capsule. The stage, mountain and pavilion shapes use smoother curves. Strong cyan, fuchsia, violet, yellow and mint zones retain their chroma through restrained bloom and a color grade after the single output conversion. The course tour fills the screen without letterbox bars.

Jump takeoff clouds and short airborne puff trails appear for the player and nearby bots, capped to keep the pack readable. The final screen uses a rounded golden podium, inflated stars, balloons, a simple result card and batched curved confetti with independent drift, spin and flutter. For loopback visual QA only, `?preview-result=win` and `?preview-result=lose` show the corresponding final result after Play; these have no effect on the published site.
