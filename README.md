# Sunset Loop GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/5337631/sunset-loop-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/5337631/sunset-loop-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Race three laps of the Sunset Loop against five rival drivers — Rosa,
Juno, Kito, Mira and Barn — each with their own car shape and pace. Brake
early for the hairpin, ride the cyan boost pads, spend coins on nitro, and
don't touch the oil: three hard hits and your race is over.

An original 2D top-down racing game: procedural canvas art, synthesized
WebAudio sound, no libraries, no network requests, no downloaded assets.

## How to play

- **↑ / W** — accelerate · **↓ / S** — brake / reverse
- **← → / A D** — steer · **SPACE** — nitro (also starts / restarts)
- **Mouse** — on-screen pedals at the bottom drive too
- **P / Esc** — pause · **R** — restart · **M** — mute

Coins feed your nitro meter, boost pads fire it for free, and every lap
pays a 500-point bonus on top of the distance you cover. Finish the race
to bank a position bonus — 1st pays 1,000.

## How to run it

Serve `game/` with any static server and open `index.html`:

```sh
node serve.ts
# then open http://localhost:8080
```

Or: `python3 -m http.server --directory game 8080`.

## Files

- `game/index.html` — the page; `game/src/` — one module per job
  (`config`, `random`, `track`, `world`, `input`, `audio`, `render`, `shots`, `main`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun
  library (`vendor/makefun-game.ts`)
- `screenshots/` — four staged renders of the game's own code
  (`?shot=start|play|lap|end`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=jp8xc64w&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
