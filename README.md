# Golden Paddy 🌾 — a golden-hour terraced paddy farming game

[![make.fun bounty](https://img.shields.io/badge/make.fun-bounty-7c3aed)](https://make.fun/bounty/best-farming-game-20261210-0800)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

An original farming game built for the [make.fun "Make the best farming game" bounty](https://make.fun/bounty/best-farming-game-20261210-0800). No network, no libraries, no build step: plain static files under `game/`, playable in desktop Chrome from `game/index.html`.

## The game

High on a hillside at golden hour, the terraces glow. You are the farmer: plow the plots, plant seeds, water them, and harvest before they wither — then do it all again tomorrow, for 20 days across 4 seasons.

- **6×4 terraced field** — every plot grows through stages: empty → plowed → sprout → growing → ripe → withered if you wait too long
- **3 seeds** — rice (5 coins, 2 days, sells 12), corn (10 coins, 3 days, sells 25), pumpkin (20 coins, 4 days, sells 50)
- **Watering matters** — a watered crop grows a full stage a day; a thirsty one only half a stage
- **4 seasons, 5 days each** — the palette shifts from spring green to harvest gold to rainy grey, and harvesting in the Gugur (harvest) season pays ×1.5
- **20 days, then the season ends** — score is coins plus harvests; your best is kept in `localStorage`
- Golden-hour sky, drifting clouds, evening fireflies, rain in the wet season, and WebAudio synth sounds (no audio files)

## Controls

| Key | Action |
| --- | --- |
| `W A S D` or `← ↑ ↓ →` | Walk the farmer |
| `Space` (tap or hold) | Use tool: plow / plant / water / harvest / clear |
| `1` / `2` / `3` | Pick rice / corn / pumpkin seed |
| Click a plot | Walk there and use the tool |
| `P` | Pause |
| `M` | Mute |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/` — the playable game as static files (`index.html` + `src/`)
- `screenshots/` — real renders of the game's own code
- `main.ts` — the hand-in program (Node 22), copies `game/` + `screenshots/` and writes `dossier.json`
- `vendor/makefun-game.ts` — copied from the kit unchanged
- `serve.ts` — tiny static server for local play-testing
