# Neon Maze

A complete, offline browser maze game in one self-contained file: [`game/index.html`](game/index.html). No build step, no libraries, no network requests — open the file and play.

Five procedurally generated neon labyrinths, each larger and tighter on time than the last. Find the glowing key, unlock the exit portal, and escape with as many coins and as much time left as you can.

## Play

- Open `game/index.html` directly in a modern desktop browser, or
- serve the folder locally:

  ```sh
  node serve.ts        # http://localhost:8080
  ```

- Press **Enter** / **Space**, or click **Enter the Maze**, to start.

## Controls

| Action | Keyboard | Touch / pointer |
| --- | --- | --- |
| Move | **W A S D** or **Arrow keys** | On-screen D-pad, or swipe the maze |
| Pause / resume | **P** or **Esc** | **Pause** button |
| Restart level | **R** | **Restart** button |
| Start / next level | **Enter** or **Space** | On-screen buttons |

Movement is continuous (not grid-step), with smooth wall sliding and collision resolution. Holding two directions moves diagonally at the same speed.

## Rules

- Each level is a fresh, always-solvable maze generated with a randomized depth-first search plus a few extra loops.
- **Coins** are worth 25 points each. Collecting every coin in a level adds a 150-point bonus.
- The **golden key** is hidden in the far half of the maze. The exit stays sealed until you pick it up; touching a locked exit tells you so.
- **Reach the green portal** after collecting the key to clear the level.
- A **countdown timer** runs during play. If it reaches zero, you lose one of your three lives and the level restarts (score returns to where it was when the level began).
- **Score**: coins, the key, a level-clear bonus, remaining-time bonus, and a bonus for each spare life.
- The **best run** is saved in the browser's local storage, when storage is available.

## Features

- **Procedural mazes** — randomized recursive-backtracker generation, braided for a few alternate routes, with a connectivity check that guarantees the exit and key are reachable.
- **Five levels** that grow from 11×8 to 21×15 cells, with more coins and tighter time budgets.
- **Responsive full-window layout** — the maze scales to fit any viewport, including 1280×800 and mobile screens; HUD and touch controls adapt.
- **Smooth animation** — frame-rate-independent movement, glowing wall trails, spinning coins, a floating key, an animated portal, particle bursts, score pop-ups, screen shake, and fading player trails.
- **Dark neon presentation** — procedural canvas backdrop, layered glow, glass HUD chips, and animated overlay cards.
- **Complete game flow** — title/instructions screen, in-game HUD (level, score, timer, coins, key, lives), per-level clear screens, pause menu, game-over screen, and a final victory screen.
- **Touch and keyboard support** — on-screen directional pad, swipe gestures, and physical keyboard controls, all usable together.
- **Accessibility niceties** — labeled buttons and canvas, a polite screen-reader status line announcing pickups, pauses, lives lost, and level results.
- **Auto-pause** when the tab loses visibility or the window loses focus.

## Optional staged scenes

For screenshots or automated checks, query parameters stage deterministic scenes:

- `?shot=start&seed=1` — title screen.
- `?shot=play&seed=1` — mid-run on level 2 (add `&level=5` for a later, harder level).
- `?shot=end&seed=1` — final victory screen.
- `?shot=over&seed=1` — game-over screen.

Staged scenes freeze the countdown and every animation, draw a fixed frame, and set `window.__shotReady = true` once the frame is staged. `seed` makes the mazes reproducible.

`window.__neonMaze` exposes a small debug surface (`state`, `teleport`, `grantKey`, `setTime`, level-flow helpers) for testing; normal play never needs it.

## Files

- `game/index.html` — the entire game (HTML, CSS, JavaScript, rendering).
- `screenshots/` — staged captures (`1-start`, `2-play`, `3-end`, `4-level5`), regenerated from the real game at 1280×800.
- `shots.json` — the query string each screenshot is staged with.
- `main.ts` — packages the game, screenshots and dossier for submission.
- `README.md` — this file.

The game deliberately has no external assets, fonts, audio, or network calls.

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200) [![rank](https://make.fun/badge/best-maze-game-20261212-1200/solor-ackerman/neon-labyrinth-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200) [![reward](https://make.fun/badge/best-maze-game-20261212-1200/solor-ackerman/neon-labyrinth-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
