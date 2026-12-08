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

## Build process

I wanted to see how much of a full obstacle-course show I could run in the browser. I put the player and 59 bots in one simulation with shared movement, collisions and checkpoints. Bots vary in when they react, how they pick a route and how much risk they'll take.

The three rounds use different rules for racing, surviving and staying above the disappearing tiles. Three.js renders the courses and characters, with crowd batching and adaptive render scale to keep a busy arena manageable.

## What I learned

I learned how much personality bots can get from timing and route choice under the same movement rules. It's also easy for the drawn course and the simulation to get out of step. If a platform moves, its visible position, collisions and the bots' decisions all have to agree.

## Gameplay preview

https://github.com/user-attachments/assets/cfea16ce-91f5-43ce-a9d7-58d151f4bb89

[Soundtrack sample credits](src/audio-assets/CREDITS.md)

