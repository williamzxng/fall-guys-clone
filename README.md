# Bean Bash

[Play Bean Bash](https://williamzxng.github.io/fall-guys-clone/) · [Watch the demo clip on X](https://x.com/willz4400/status/2123817314567192798)

Customize your bean and take on 59 bots in three elimination rounds. Race through Jellybean Junction, dodge the spinning beams in Lollipop Loop, then outlast the other finalists on crumbling honeycomb tiles.

## How it works

Three.js renders the courses and characters. All 60 contestants run in a local simulation, so a bot can push the same block you need to climb. `src/simulation.mjs` handles the contestants and `src/round-rules.mjs` decides who qualifies. The build copies the game and its Three.js dependency into `dist/`.

## Run locally

```sh
npm ci
npm run build
npm run dev
```

[Soundtrack sample credits](src/audio-assets/CREDITS.md).
