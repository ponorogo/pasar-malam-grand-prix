# Payung Panas GP — Night Fair Kart Racing

**8 umbrella food-carts · 3 laps · 5 comeback items · 2-tier drift boost ·
1 dirt-alley shortcut · 7 AI rivals · keyboard + mouse · 100% procedural,
zero assets, zero network.**

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ponorogo/pasar-malam-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ponorogo/pasar-malam-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Eight umbrella food-carts — bakso, sate, martabak, es teh, soto, rujak, klepon and
you — race three laps around the ferris wheel at an Indonesian night fair
(*pasar malam*): striped market tents, strings of warm bulbs, cheering crowds,
and one dirt-alley shortcut (*gang pintas*) for the brave.

## Play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit
http://localhost:8080). No build step, no network, no assets — every pixel and
every sound is generated in code.

- **Drive:** Arrow keys / WASD — or hold the mouse to steer toward the pointer
- **Drift:** hold **Shift** through a corner, release for a boost
- **Item:** **Space** / E / right-click
- **Pause:** P · **Restart:** R · **Mute:** M

You start 6th on the grid. A finish you can cross first — if you earn it.

## The race

- **3 laps, 8 racers.** Seven AI rivals follow racing lines, brake for the tent
  hairpins, dodge slicks, swerve for item crates and use their items; gentle
  rubber-banding keeps the pack a race, not a parade.
- **Items with comebacks:** leaders roll defence, trailers roll fireworks.
  - 🌶 **Chili Boost** — instant fire
  - **Sambal Rocket** — a homing bottle for the kart ahead
  - **Sambal Slick** — a glossy puddle; one spin, exactly once
  - **Kerupuk Shield** — a giant cracker that eats one hit
  - **Petasan Bomb** — a lobbed firecracker; everyone nearby spins
- **Drift boost:** charge through a corner (sparks turn blue, then orange),
  release to launch.
- **The gang pintas shortcut:** a dirt alley cuts straight across the tent
  hairpins — crates narrow both mouths and an item crate waits inside, so the
  fast line is also the risky one. Off the asphalt (and outside the alley)
  the fairground dirt caps your speed.
- **Boost pads** on the straights, **item crates** on three rows plus one in
  the alley, a live minimap, standings, lap times and a best-finish record.
- **A complete race, start to finish:** title screen → countdown on the grid
  → 3 laps with a live lap counter and position → final-lap callout → results
  table with every racer's time. Original names, art and sound throughout —
  no commercial-game assets or likenesses.
- **Sound:** a puttering cart engine that follows your speed, a gamelan-flavoured
  pentatonic loop and item stingers — all WebAudio oscillators, no audio files.

## Structure

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/config.js` — tuning, racers, items, palette
- `game/src/track.js` — the spline circuit, shortcut, decor placement
- `game/src/world.js` — simulation: physics, drifting, AI, items, laps
- `game/src/render.js` — procedural canvas art (pre-rendered fairground + karts)
- `game/src/hud.js` — HUD, minimap, title/countdown/results screens
- `game/src/audio.js` — synthesised engine, music and effects
- `game/src/input.js` — keyboard + mouse
- `game/src/shots.js` — deterministic `?shot=grid|race|item|finish` scenes the
  screenshots were taken from (real simulation, autopilot-driven)
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — tiny local static server for play-testing

## Screenshots

Real frames of the game itself, staged by `game/src/shots.js` and captured in
headless Chromium at 1280×720:

1. `1-race.jpg` — final lap, 3rd of 8: the pack fighting past the ferris
   wheel, chili in hand, drift boost lit at 103 km/h, minimap + standings live.
2. `2-grid.jpg` — all eight food-carts on the starting grid under the gantry.
3. `3-item.jpg` — "SAMBAL ROCKET HIT!" mid-race, lap 2/3, item crates on the
   road and a rocket ready in the item slot.
4. `4-finish.jpg` — "YOU WIN!": 1st of 8, full results table, race-again.

## License

MIT — see `LICENSE`.
