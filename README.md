# EMBERDRIFT

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/MARUGAMIII/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/MARUGAMIII/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A neon arcade shooter for the make.fun "Make the best arcade game" bounty
(`best-arcade-game-20261201-2000`).

Pilot the ember-wisp **Kestrel** through the Shattered Reef: blast void
shards, harvest star-embers, graze danger for combo, and survive waves that
get faster and meaner. Every 5th wave the **Void Maw** wakes.

## How to play

| Input | Action |
| --- | --- |
| WASD / Arrow keys or mouse | Move (the wisp drifts toward the mouse) |
| Hold Space or mouse button | Fire |
| Shift (or right mouse button) | Dash — brief invulnerability |
| P | Pause |
| M | Mute |
| R / Enter | Restart after game over |

- **Score** is big at the top centre; **wave** at the top left; **lives**
  (hearts) counted in the top-right corner; combo bar under the score.
- Kills, embers and near misses raise the combo multiplier (up to x8).
  Clearing a wave pays a bonus. Every 10,000 points earns an extra life.
- Power-ups drop from shards: **S** triple shot, **R** rapid fire,
  **A** Aegis shield, **+** extra life.
- Mines explode into a ring of bolts when destroyed — keep your distance.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Open `game/index.html` in desktop Chrome. No build step, no network
request: all art is drawn on canvas and all sound is synthesised with
WebAudio. Screenshots live in `screenshots/` (taken with `?shot=` URLs,
see `shots.json`).

## Layout

- `game/index.html` — the page; `game/src/` holds one file per job:
  `config.js` (tuning), `random.js` (seeded RNG), `audio.js` (synth SFX +
  bass loop), `input.js` (keyboard + mouse), `entities.js` (wisp, shards,
  bolts, embers, particles), `world.js` (score, combo, waves, collisions),
  `render.js` (canvas art, HUD, screens), `shots.js` (screenshot driver),
  `main.js` (loop + state machine).
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## License

MIT — see `LICENSE`.
