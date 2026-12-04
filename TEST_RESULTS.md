# STARFALL PROSPECTOR — Test Results

Rebuilt from scratch in a fresh post-opening session (v2). All outputs below are real runs of this package's own code, 2026-12-04.

## sim-test — 21/21 passed

`node sim-test.mjs` (Node, no browser; pure modules only)

- sector: 12 systems / 24 planets / 60 sites
- sector: graph connected, 18 edges
- sector: 4 depots, 6 relics
- nav: legFuel symmetric, route SOLENNE→CALDER exists
- random: same seed, same sequence
- state: fresh game at SOLENNE, fuel 100, hull 100, time 0
- state: score 800 at start, chart BRAE → 2830
- state: survey one-time, anomaly yields data
- state: contract c01 completes at 9 charts
- economy: sellAll pays 3/2/5 per unit
- economy: buyUpgrade u1 costs 180, maxFuel 150
- nav: jump SOLENNE→BRAE ok, fuel spent
- nav: jump SOLENNE→TALON rejected (no direct route)
- nav: jump with 1 fuel rejected
- nav: refuel 10 costs 40 cr; poor ship rejected
- hazards: flare warning at 30s to first hit
- hazards: flare hit unsheltered, hull 78
- physics: thrust burns fuel, drift persists
- physics: planet collision at speed damages hull
- hazards: rescue costs 250 + half cargo, depot, fuel 50
- state: hull 0 loses ship with WHY + FIX

## play-test — 30/30 passed

`node play-test.mjs` (headless Chromium via CDP, own serve.ts on port 8123)

- serve: / , /src/main.js, /src/config.js all 200; index.html has no external refs
- 4 staged screenshots (?shot=cover|route|survey|complete): __shotReady true each
- 0 console errors / exceptions across all targets
- 0 external (non-localhost) requests
- Live input: Enter starts, W thrust burns fuel, Space scan fires a pulse,
  J opens the nav panel, P pauses/resumes, H help opens/Esc closes,
  M toggles mute, R restarts (fuel back to 100), save written to localStorage
- Complete shot shows the results screen

## Screenshots (real renders, 1280×800)

| file | bytes | cap |
|---|---|---|
| 1-cover.jpg | 126,821 | ≤ 262,144 |
| 2-route.jpg | 129,798 | ≤ 262,144 |
| 3-survey.jpg | 116,819 | ≤ 262,144 |
| 4-complete.jpg | 56,333 | ≤ 262,144 |

- Cover staging (verified in Node): 11/12 systems, 54/60 sites, 10 contracts,
  2 relics, 5000 lifetime credits → SURVEY SCORE **47,980** exactly
  (8,800 + 22,680 + 12,000 + 4,000 + 500). Flare in 00:28, current contract
  GRAND SURVEY due 03:00, both routes labelled fuel/ETA, recovery history
  with WHY + FIX. Vision-checked: no text overlaps, no clipped labels.
- Complete staging: 12/12 systems, 60/60 sites, 18 contracts, 6 relics,
  7640 lifetime credits → SURVEY SCORE **69,164**.

## main.ts — deterministic, 2× byte-identical

```
MAKEFUN_OUTPUT_DIR=/tmp/starfall-out1 node main.ts
MAKEFUN_OUTPUT_DIR=/tmp/starfall-out2 node main.ts
sha256 dossier.json (both runs):
2eae32ecb41d6d99776394801cfbbb1ae653e1150dc4b427e1ce0b511477f7b2
dossier.json: 655,680 bytes | text: 79,869 bytes (cap 163,840) | 4 images, cover idx 0
```

## Gate caps (from the checklist)

- game/: 16 files, 79,010 bytes (cap 993 entries / 48 MiB)
- screenshots: 4 files, largest 129,798 bytes (cap 4 / 262,144 each)
- dossier text: 79,869 bytes (cap 160 KiB)
- main.ts derives REPO from import.meta.url — never process.cwd()
  (the grader runs the entrypoint with cwd=/ and no game/ there)
- vendor/makefun-game.ts copied from the kit starter (sha256
  dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129);
  LICENSE MIT from the kit starter. All other code written fresh in this session.

## Bugs found by the tests and fixed in v2

- `nav.refuel()` with no amount produced NaN fuel → default is now a full tank.
- `main.js` imported `adjacentSystems` before it existed in nav.js → module
  failed to load (blank canvas). Export added.
- `drawMinimap`/`drawSectorMap` destructured sector edges as arrays; edges are
  `{a, b}` objects → render loop died after the first play frame. Fixed.
- Cover HUD overlaps (top bar, resource bar, score strip) and route labels
  hidden behind the banner / struck through by their own dashed lines →
  layout re-spaced, labels on dark chips kept out of the banner band.
- Cover banner read "Ember RELIC RELIC SURVEYED" (site name already carries
  the type) → title now uses the site name as-is.
