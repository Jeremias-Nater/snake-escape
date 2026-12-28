# Notes for coding agents

No build step, no dependencies. GitHub Pages serves the repo root from `main`. All paths are relative, so it works in a subfolder.

| Path | What it is |
|---|---|
| `index.html` | The whole game: menus, CSS, one script. English texts are the keys of the German table `DE`. |
| `levels/<n>.txt` | 5000 levels, 250 per file, made by `tools/gen-levels.mjs` (about two minutes on 4 cores; the same code gives the same levels). Loaded when needed. Players' progress goes by level number, so don't change levels that are out. |
| `tools/levels-lib.mjs` | Level format and solver. `node tools/test-levels.mjs` checks every level. |
| `sw.js` | Offline copy. It stores every level file at install. Network first, so a push reaches players on their next visit. |
| `tools/icon.svg`, `tools/make-icons.mjs` | App icons (needs playwright). |

- A snake that leaves never blocks another one, so any order of free snakes solves a level and a player can't get stuck.
- Owner's decisions: no diagonal snakes, coloured snakes, tap and hold shows the line, pinch zoom and pan, no power-ups, install steps identical to Swellrider (keep the two in step).
- All levels are open from the start, because an app on the iOS Home Screen has its own empty storage.
- Owner: the end of a level should feel like a success (praise, confetti, fanfare); it shows the time taken, but there is no time limit and no clock while playing. A snake that gets out has happy eyes at once, without holding anything up.
