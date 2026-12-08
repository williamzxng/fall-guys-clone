# Bean Bash

[**Play Bean Bash**](https://williamzxng.github.io/fall-guys-clone/) · [Gameplay preview](#gameplay-preview)

Bean Bash is a browser obstacle-course game with one player and 59 simulated opponents. Race through Jellybean Junction, survive Lollipop Loop, then stay above the disappearing tiles in the finale. A show cuts the field from 60 to 30 to 15 before selecting a winner. If you are eliminated, you can spectate.

**Stack** · JavaScript modules, Three.js, Web Audio, local browser storage, Node.js build and test scripts, GitHub Pages.

## Controls

| Action | Input |
| --- | --- |
| Move relative to the camera | WASD or arrow keys |
| Look or zoom | Mouse or scroll wheel |
| Jump and dive | Space to jump, left click or E to dive |
| Grab or brace | Hold right click or Shift |
| Toggle auto-run or open the menu | V or Esc |

Start with the race if you want to test ramps, jumping, or block pushing. Follow through to the finale when testing round transitions or spectators.

## How a show is built

1. **Build courses around shared simulation constants.** The simulation defines track segments, heights, gaps, checkpoints, and obstacle positions. The scene builds their visible counterparts. If you move a prop involved in collision, check both its visual placement and the matching simulation geometry.
2. **Run the contestants on the same rules.** The browser advances a `Match` at 60 ticks per second. Players and bots share movement, collisions, checkpoints, and obstacles. Bot styles vary their timing, route choice, and tolerance for risk, so opponents still compete without all making the same move.
3. **Apply a different rule set per round.** The race qualifies finishers. The survival round advances the remaining players, and the finale removes floor tiles as the field narrows. Round rules and qualification limits are testable without drawing a frame.
4. **Present the full field.** Three.js renders procedural characters and courses. The presentation code handles the orbit camera, lobby, round introductions, spectators, and result screens. Crowd batching and adaptive render scale reduce the cost of drawing a busy arena.

## Find your way around the code

| File | Responsibility |
| --- | --- |
| [src/main.mjs](src/main.mjs) | Browser entry point, scene updates, fixed-step loop, UI, and camera |
| [src/simulation.mjs](src/simulation.mjs) and [bot-style.mjs](src/bot-style.mjs) | Match, movement, obstacles, competitors, and bot variation |
| [src/round-rules.mjs](src/round-rules.mjs) and [ride-rules.mjs](src/ride-rules.mjs) | Elimination logic and moving-platform behavior |
| [src/characters.mjs](src/characters.mjs), [course-fixtures.mjs](src/course-fixtures.mjs), and [scenery.mjs](src/scenery.mjs) | Character geometry, course props, and rendering |
| [scripts/build.mjs](scripts/build.mjs) | Copies source and vendors the Three.js modules into `dist/` |

## Run and check a change

Use Node.js 22 or newer and a browser with WebGL 2.

```sh
npm ci
npm run build
npm run dev
```

Open `http://127.0.0.1:5173/`. The local server serves the built `dist/` directory, so rerun the build after editing `src/`. In another shell run `npm test` to check race movement, bot behavior, ride rules, match progression, and audio. The [Pages workflow](.github/workflows/pages.yml) builds and publishes from `main`.

For manual QA, start a show, confirm the player can jump and cross an obstacle, then check qualification and spectator flow. For audio assets, refer to the [soundtrack sample credits](src/audio-assets/CREDITS.md).

## Gameplay preview

[![Bean Bash gameplay preview](https://pbs.twimg.com/amplify_video_thumb/2123814928528310278/img/j7HxxjtZ3SxGjhYa.jpg)](https://x.com/willz4400/status/2123817314567192798)

[Watch the original recording on X](https://x.com/willz4400/status/2123817314567192798).
