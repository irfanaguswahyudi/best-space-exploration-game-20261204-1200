# TEST_RESULTS — STARFALL PROSPECTOR (best-space-exploration-game-20261204-1200)

Real outputs from real runs on 03 Dec 2026. All commands run from the package
directory; dev server on port 8080 (`node serve.ts`).

## 1. sim-test.mjs — Node logic tests (21 checks)

`node sim-test.mjs` — **ALL PASS**

- sector: deterministic for seed 7; seed 8 differs
- sector: 12 systems / 24 planets / 60 sites / 5 sites per system / 4 outposts /
  5 asteroid fields (72 rocks) / 420 background stars
- sector: no planet on a depot pad — closest planet-depot 222u
- score: parts add to 47,980 (systems 8,800 + sites 22,680 + contracts 12,000 +
  relics 4,000 + credits 500); weights 800/420/1200/2000/÷10
- contracts: satisfied c01 not offered; first offered is c02
- rescue: costs 150 cr (500 → 350), halves cargo (20/10/8 → 10/5/4), +90 s
  mission time, respawns at depot with 50 fuel / 60 hull, recorded in history
- fuel: burn 1.75/s at full thrust (1.7 + 0.05)
- contracts: ledger progress for ORE HAUL = 20

## 2. play-test.mjs — headless browser play-test over CDP (30 checks)

`node play-test.mjs 8080` — **ALL PASS** (Playwright Chromium 1255, real key
input via Input.dispatchKeyEvent, console + network monitored)

- boot: `__game` exposed, title screen, 12 systems / 60 sites
- launch: Enter → play screen
- fly: ship moves under thrust (288u in 2 s), fuel burns (100.0 → 96.4),
  mission clock runs (0.6 s → 2.6 s)
- scan: fires (cooldown 7.6 s), charts home system (1), reveals new sites at
  system 1 (11 → 15 revealed), charts system 1 (2)
- survey: completes and counts (0 → 1), pays credits, log has discovery
- depot: F sells ore + refuels (fuel 20 → 101, credits 500 → 398); C accepts a
  contract; U buys cheapest upgrade (cargo)
- nav: Tab sets a target (site)
- pause: P pauses / resumes; help: H opens / closes
- flare: warning fires; sheltered at depot, no damage (hull 100 → 100);
  starfall spawns after flare (1 field); game loop alive after flare
  (time 11 → 47)
- score: live state computes (2,030 at that point)
- console: zero errors; network: zero failed requests

Bugs this suite caught and fixed (see git history / checklist):

1. `screenKeys()` cleared the pressed-key set (`endStep()`) before `step()`
   ran, so Space/F/C/U/Tab never fired in real play. Fixed with one-shot
   `consume()` in `input.js` + `main.js`.
2. `flareHits()` used undefined `f.active` (should be `G.flare.active`) —
   uncaught ReferenceError that killed the rAF loop at the first flare.
3. Planets could spawn on top of a depot pad (first planet ring 190u vs depot
   at 192u) and graze a parked ship. Generation now re-rolls planet angles
   within 180u of a pad; a depot is also shelter by definition now.
4. Accepting an already-satisfied contract paid out instantly for nothing.
   `availableContracts()` now filters satisfied contracts.
5. Missing favicon caused a 404 on every load. Added `<link rel="icon"
   href="data:,">`.

## 3. Screenshots — rendered from the game code (1280×800 JPEG q88)

`./take-shots.sh 8080` (Playwright Chromium headless, `?shot=<name>&seed=7`):

| file | bytes | limit |
|---|---|---|
| 1-cover.jpg | 196,795 | ≤ 262,144 |
| 2-route.jpg | 199,240 | ≤ 262,144 |
| 3-survey.jpg | 172,863 | ≤ 262,144 |
| 4-complete.jpg | 114,897 | ≤ 262,144 |

Vision-checked (rendered frames, 5 rounds): log-entry overlap fixed
(wrapText baseline accounting), route label clamped below the banner, system
labels drawn after planets, survey shot moved to TALON (no depot) with the ice
world staged in-frame, results screen filled with top discoveries. After
critique R1 (80/100): cover restaged as a frontier decision frame (fuel 20,
OUT 10 · BACK 4 · RESERVE 6, contract 00:55 left, flare 00:28), survey shot
restaged as the discovery payoff (relic surveyed, RELIC SEEKER 1/1 complete),
starfall sites given a gold halo + sparkle identity, drift streak fixed to
world-space velocity, route label shows the return leg for system targets,
depot hint names the upgrade effect, map view dims uncharted systems. After
critique R2 (90/100): cover fuel tightened to 16 so the choice is priced —
BRAE round trip leaves RESERVE 2, taking the cache first leaves RESERVE 0
(arriving empty on the return leg — the label says the number, it does not
overclaim "stranded"), both labels show it; route label names the
return depot ("BACK 4 → SOLENNE", ETA next to OUT); burn labeled "1.75/s
max" (route fuel is the predicted trip total); surveyed sites stay visible
(filled relic + green ring + "SURVEYED ✓"); survey banner shows the score
delta ("score +2,445"); results screen adds a "Standout find" line; banner
quantifies the starfall fields ("relic +250 cr · anomaly +110 cr"). After
critique R3 (93/100): detour accounting made honest (label now shows the true
extra cost via the alternative, "DETOUR +2 · RESERVE 0"); cover contract
changed to TWIN RELICS 1/2 — the pictured detour IS the second relic, so
both branches stay defensible; alternative route line restored to 2px (1px
would be ~0.6px at 768 wide); survey+contract completion now shares one
combined banner (site identity + reward survive); banner box auto-sizes to
its text. Scores read off the frames verify: cover 29,800 · route 9,930 ·
survey 22,275 · complete 56,440. The 768×480 fitted cover was inspected:
title, fuel, flare, contract, score and recovery history stay legible; the
discovery log is small but decipherable at that size.

## 4. Determinism — main.ts twice

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out1 node main.ts   # dossier.json 982,668 bytes
MAKEFUN_OUTPUT_DIR=/tmp/out2 node main.ts   # dossier.json 982,668 bytes
diff <(sha256sum of all files in out1) <(sha256sum of all files in out2)
# → no differences: DETERMINISTIC
```

Output: 21 files (game/ 93,727 bytes, 4 screenshots, dossier.json 982,668
bytes < 1.5 MiB). Dossier keys: cover, images, schema, text. Source text
(91,392 bytes + index.html) fits the 160 KiB dossier text cap.

## 5. Kit check — site's own pre-submit checks (worktree, no repo/bundle yet)

`node <kit>/cli/makefun.mjs check --kit <kit> --repo . --worktree --json`:

- **pass**: snapshot (intake caps), license_osi, entrypoint (main.ts at root)
- **fail** (expected at builder stage, parent's steps): `competition_open`
  (competition opens 2026-12-04T12:00:00Z; checked 03 Dec), `transcripts_present`
  (no transcript bundle yet — parent bundles at submit)
- **submission-phase** (parent's steps): repo_public, repo_owner,
  repo_created_after_open, commit_in_repo, duplicate_snapshot

Note: the check notes the kit's CLI copy differs from the copy the site serves
now at the same kit level 94 (a CLI rebuild, no level change). Re-download is
the parent's call at submit time if the site warns.
