# Golden Hour Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/HALCYON1803/golden-hour-cup-v2/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/HALCYON1803/golden-hour-cup-v2/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**You are J. Lark, number 11.** A 5-a-side soccer game played from behind the
striker at golden hour in Lantern Bay Arena — Harbour Lights vs Ember Rovers,
one match, one cup, 90 minutes plus golden goal.

## How it plays

- **Move** with WASD or the arrow keys. **Pass** with X, **shoot** with Space,
  **dribble-burst** with Shift — or click the on-screen PASS / SHOOT / DRIBBLE
  buttons with the mouse.
- **Three-Pass Momentum:** three good passes in a row fill the meter, and the
  next shot becomes a POWER SHOT no keeper stops. Lose the ball and the meter
  empties.
- **Stamina:** sprinting drains it; a tired Lark runs slower. Shape the move
  instead of chasing the ball.
- **The match:** 90:00 on the clock, one game minute a real second. Level at
  full time and the next goal wins it — golden goal.

## The story it tells

Lark's hat-trick — 9', 78', 83' — answers Okafor's 14' equaliser, and Harbour
Lights lift the cup 3–1 at Lantern Bay. Shots 13–10, passes 15–17, possession
50%–50%, saves 9–10, crowd peak 100.

## Shots

1. **Cover** — kickoff at golden hour: "YOU ARE J. LARK 11".
2. **Momentum** — 77:41, 1–1, meter 2/3: "PASS NOW", Diaz open ahead.
3. **Power Shot** — 83:05, meter full: the hat-trick strike, keeper diving.
4. **Full Time** — 3–1, the board with every number of the match.

## Run it

```sh
node serve.ts
# open http://localhost:8080 — or ?shot=cover&seed=1 for the staged frames
# headless self-test (plays a full match with a bot): /?selftest=1
```

## Files

- `game/index.html` — the page: canvas, on-screen controls, status line.
- `game/src/config.js` — tuning, palette, the match story.
- `game/src/random.js` — seeded random for deterministic frames.
- `game/src/world.js` — the match: players, ball, clock, momentum, goals.
- `game/src/render.js` — golden-hour pitch, stands, chibi players, HUD.
- `game/src/input.js` — keyboard and mouse.
- `game/src/shots.js` — the four staged screenshot scenes.
- `game/src/main.js` — boot, live loop, headless self-test (`?selftest=1`).
- `main.ts` — the hand-in program: copies the game and writes `dossier.json`.
- `shots.json` — the four staged frames, in cover order.
