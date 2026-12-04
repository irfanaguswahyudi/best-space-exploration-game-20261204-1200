# STARFALL PROSPECTOR — best-space-exploration-game-20261204-1200

[![bounty](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![owner](https://img.shields.io/badge/owner-irfanaguswahyudi-green)](https://github.com/irfanaguswahyudi)
[![repo](https://img.shields.io/badge/repo-best--space--exploration--game--20261204--1200-lightgrey)](https://github.com/irfanaguswahyudi/best-space-exploration-game-20261204-1200)

A complete space exploration game: chart **12 systems**, survey **60 sites**,
take **18 contracts**, install **9 upgrades**, and survive the solar flare cycle —
whose aftermath, the STARFALL, scatters rich debris fields and clears a shortcut
lane. Fuel is the clock: thrust burns 1.7/s, life support 0.05/s, so every route
is a decision. Rescue is never free (150 cr + half cargo + 90 s).

## Play

```sh
# Dev server (any static server works)
node serve.ts            # http://localhost:8080/game/
# or: python3 -m http.server 8080
```

Open `game/index.html` in desktop Chrome. Keys: **WASD/arrows** fly, **Space** scan,
**E** (hold) survey, **Tab** cycle target, **F** sell + refuel at a depot,
**C** contract, **U** upgrade, **P** pause, **H** help, **M** mute, **R** restart.
Saves to localStorage (versioned, `starfall-prospector-v1`).

## Layout

- `main.ts` — entrypoint (Node 22, stdlib only). Copies `game/` + `screenshots/`
  to the output dir and writes `dossier.json` via the vendored kit library.
  Deterministic: two runs are byte-identical.
- `vendor/makefun-game.ts` — kit copy, unchanged.
- `game/index.html` — canvas 1280×800, module entry `./src/main.js`, no network.
- `game/src/` — one job per file: `config.js` (tuning + authored 12-system graph,
  18 contracts, 9 upgrades), `random.js` (mulberry32), `sector.js` (generation:
  exactly 12 systems / 24 planets / 60 sites / 5 asteroid fields),
  `state.js` (authoritative state + lifetime ledger + score),
  `physics.js` (thrust/drift, gravity, collisions, rescue),
  `nav.js` (route fuel/ETA/reserve, brake assist), `scan.js` (scan/survey,
  one-time payouts, contracts, win), `economy.js` (sell/refuel/upgrades),
  `hazards.js` (flare cycle 150 s / 30 s warning, shelter 280u, starfall),
  `render.js` (world + dense HUD), `ui.js` (title/results), `audio.js`
  (procedural WebAudio), `input.js` (keyboard/mouse), `shots.js` (4 canonical
  staged saves), `main.js` (fixed-step 1/60 loop, shot mode).
- `screenshots/` — 4 staged frames (1280×800 JPEG): late-game cover, route
  planning (map view), scan + survey, Grand Survey complete.
- `shots.json` — the 4 shot definitions (`?shot=<name>&seed=7`).
- `take-shots.sh` — headless Chromium capture + JPEG conversion.
- `sim-test.mjs` — Node logic tests (21 checks). `play-test.mjs` — headless
  browser play-test over CDP (30 checks, real key input).
- `TEST_RESULTS.md` — real outputs of both suites + determinism + kit check.

## Score

`systems × 800 + sites × 420 + contracts × 1200 + relics × 2000 + credits-earned ÷ 10`
— every term is shown decomposed on the HUD and the results screen, so the
score is always auditable. Late-game example: 11×800 + 54×420 + 10×1200 +
2×2000 + 5000÷10 = **47,980**.

## Quick test

```sh
node sim-test.mjs        # logic tests, no browser
node play-test.mjs 8080  # full browser play-test (needs the dev server)
node main.ts             # writes game/ + screenshots/ + dossier.json to /output
```
