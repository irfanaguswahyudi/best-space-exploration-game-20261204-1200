# STARFALL PROSPECTOR — A Grand Survey

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200?ref=rxbkfby6)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/irfanaguswahyudi/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200?ref=rxbkfby6)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/irfanaguswahyudi/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200?ref=rxbkfby6)

A top-down 2D space exploration game: fly a survey vessel across 12 systems, scan and survey 60 sites, take 18 contracts, survive the solar flare cycle — and finish the GRAND SURVEY. Runs offline in desktop Chrome from static files — no network requests, no build step, no libraries.

Fuel IS the clock. Every burn, every jump, every second of life support spends it, and the only refuel is at a depot. A solar flare hits every 120 s: shelter at a depot or take 22 hull — but the flare leaves STARFALL debris behind, rich sites and a −40% fuel shortcut for whoever dares to fly back out.

## Play

```sh
node serve.ts            # serves game/ on http://localhost:8000
```

Open http://localhost:8000. **WASD / Arrows** fly (the ship drifts — brake by thrusting against motion), **Space** scans, **F** (hold) surveys a revealed site, **J** opens the jump planner, **E** docks at a depot, **P** pauses, **H** help, **M** mute, **R** restart. Depot keys: **1** refuel, **2** repair, **3** sell cargo, **4** buy the next upgrade.

## What makes it an exploration game

- **Fuel is the decision.** Every jump shows FUEL / ETA / RESERVE before you commit, and the return leg is priced with it. Run dry and the rescue costs credits, half your cargo and 90 seconds — never free transport.
- **The survey is the score.** SURVEY SCORE = systems×800 + sites×420 + contracts×1200 + relics×2000 + lifetime credits earned÷10. Spending never punishes it — the strip at the bottom decomposes all five terms, live.
- **Contracts with teeth.** 18 contracts with deadlines and real goals (chart nine systems, twin relics, 60-site Grand Survey). Expired contracts fail; completed ones pay.
- **Flares change the map.** After every flare, cache and anomaly sites in your system turn STARFALL: +120 value, revealed, and the system's legs get a −40% fuel shortcut.
- **Losing teaches.** Hull 0 ends the ship with a WHY and a FIX line, and the recovery history on the HUD keeps your rescues, last cause and cost visible.

## Files

- `game/index.html` — the game shell (canvas 1280×800, no external refs)
- `game/src/config.js` — tuning, 12-system roster, 18 contracts, 9 upgrades
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/sector.js` — deterministic sector: 12 systems, 24 planets, 60 sites, authored 18-edge route graph
- `game/src/state.js` — one authoritative state + ledger (score, contracts, rescue, save v1)
- `game/src/physics.js` — Newtonian thrust + drift, gravity wells, collisions
- `game/src/nav.js` — route costs, jumps, docking, refuel
- `game/src/scan.js` — scan pulse, survey channel, starfall reveal
- `game/src/economy.js` — contracts, upgrades, selling, repair
- `game/src/hazards.js` — flare countdown, shelter call, asteroid drift
- `game/src/render.js` — canvas world renderer (planets, sites, ship, routes, sector map)
- `game/src/ui.js` — HUD rails, menus, results screens
- `game/src/audio.js` — procedural WebAudio (thrust hum, scan, chime, alarm)
- `game/src/input.js` — keyboard + mouse input (one-shot consume)
- `game/src/shots.js` — deterministic screenshot staging (cover / route / survey / complete)
- `game/src/main.js` — boot, fixed-step 60 Hz loop, screens, shot mode
- `main.ts` — entrypoint: copies game/ + screenshots/ to the output dir and writes dossier.json via vendor/makefun-game.ts (REPO from import.meta.url, never process.cwd())
- `serve.ts` — minimal static server (Node stdlib only)
- `screenshots/` — 4 real renders of the game's own code (see shots.json)
- `TEST_RESULTS.md` — real test output (sim + browser + gate caps)
