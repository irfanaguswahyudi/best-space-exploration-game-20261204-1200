// STARFALL PROSPECTOR — deterministic screenshot staging.
// Each shot is a CANONICAL SAVE: a valid game state built through the same
// state object normal play uses, rendered by the ordinary renderer. No
// fast-forward, no painted standings: every number on screen is real state.
import { CFG } from './config.js';
import { newGame, logEvent } from './state.js';
import { dist } from './sector.js';

function markSitesDone(G, count, skip = new Set()) {
  let done = 0;
  for (const site of G.sector.sites) {
    if (done >= count) break;
    if (skip.has(site.id)) continue;
    site.done = true;
    site.revealed = true;
    done++;
  }
  G.sitesSurveyed = done;
  return done;
}

function chartSystems(G, count) {
  let n = 0;
  for (const sys of G.sector.systems) {
    if (n >= count) break;
    sys.charted = true;
    n++;
  }
  G.systemsCharted = n;
}

function setLog(G, entries) {
  // entries: [timeSeconds, text, kind], newest first.
  G.log = entries.map(([t, text, kind]) => ({ t, text, kind }));
}

function placeShip(G, x, y, angle, vx = 0, vy = 0) {
  G.ship.x = x;
  G.ship.y = y;
  G.ship.angle = angle;
  G.ship.vx = vx;
  G.ship.vy = vy;
  G.cam.x = x;
  G.cam.y = y;
}

// ---- 1-cover: FRONTIER decision frame (7/12, 35/60, fuel 20, flare 28 s,
// contract 55 s left) ----
// R1 critique: the old late-game cover (11/12, 54/60, reserve 60) showed an
// expedition already finished and a route decision with nothing at stake.
// This state is mid-expedition with an obvious frontier: 5 systems still
// uncharted, fuel 20 with a 9-out/4-back leg to BRAE (reserve 7), a flare
// in 28 s, and a contract expiring in 55 s. The starfall relic field sits
// in-frame as the rich alternative.
function shotCover(seed) {
  const G = newGame(seed);
  G.screen = 'play';
  G.time = 585; // 09:45
  // Two starfall fields near VESTA, left by the last flare: the relic
  // cache is the rich alternative the route label can point at.
  const vesta = G.sector.systems[2];
  // Upper-left quadrant: clear of the route label (bottom centre) and of
  // the banner (top centre), so its RICHER label never collides with either.
  const sfRelic = {
    id: 'sf-cover-0', name: 'STARFALL-1A', type: 'relic cache', res: 'relic',
    amount: 1, credits: 250, x: vesta.x - 220, y: vesta.y - 200,
    system: 2, done: false, revealed: true, starfall: true,
  };
  const sfAnom = {
    id: 'sf-cover-1', name: 'STARFALL-1B', type: 'anomaly', res: 'data',
    amount: 14, credits: 110, x: vesta.x - 260, y: vesta.y + 260,
    system: 2, done: false, revealed: true, starfall: true,
  };
  G.sector.sites.push(sfRelic, sfAnom);
  markSitesDone(G, 35);
  chartSystems(G, 7);
  G.contractsDone = 6;
  G.doneContracts = ['c01', 'c02', 'c03', 'c04', 'c05', 'c06'];
  // Active contract must read incomplete and urgent: TWIN RELICS 1/2,
  // 55 s left (deadline text turns red under 60 s). The pictured detour —
  // survey the STARFALL relic — IS the second relic, so the cache choice
  // directly advances this contract: both branches stay defensible.
  G.activeContracts = [{ id: 'c12', acceptedAt: 465, deadlineAt: 640 }];
  G.upgrades = ['scanner', 'drill'];
  G.ship.fuelMax = 100;
  G.earned = { credits: 3000, ore: 130, ice: 95, data: 60, relics: 1 };
  G.res = { credits: 620, ore: 18, ice: 12, data: 8, relics: 1 };
  // Fuel 16: BRAE out 10 + back 4 leaves reserve 2 — the plan works, but
  // barely. Taking the cache first (2 fuel) leaves reserve 0: stranded on
  // the return leg. That is the cover's decision, priced in both labels.
  G.ship.fuel = 16;
  G.ship.hull = 76;
  G.flare = { nextIn: 0, warnIn: 28, active: 0, count: 1 };
  G.sector.starfallCount = 1;
  G.rescues = 1;
  G.lastLoss = {
    cause: 'FLARE — caught in open space', cost: 150,
    fix: 'FIX: shelter within 280u of a planet or outpost before the flare hits.',
    at: 468,
  };
  G.losses = [G.lastLoss];
  // Ship mid-flight near VESTA's banded giant, thrusting toward BRAE
  // (nearest uncharted system): the route is a commitment, not a hop.
  const planet = vesta.planets[0];
  placeShip(G, planet.x + 150, planet.y + 90, 0.9, 48, 52);
  const brae = G.sector.systems[8];
  G.target = { kind: 'system', obj: brae, x: brae.x, y: brae.y };
  G.fx.scan = { x: G.ship.x, y: G.ship.y, r: 320, max: 1050, t: 0.35 };
  G.fx.banner = { text: 'STARFALL FIELDS AVAILABLE — 2 RICH SITES', sub: 'from the last flare · relic +250 cr · anomaly +110 cr', t: 0.4 };
  G.fx.thrust = 1;
  setLog(G, [
    [575, 'STARFALL — the flare scattered 2 rich debris fields and cleared a lane.', 'good'],
    [540, 'DISCOVERED — Kappa-214 (relic cache) · RELIC +250 cr. 35/60 sites.', 'good'],
    [512, 'SYSTEM CHARTED — MERIDIAN (green dwarf). 7/12 systems.', 'good'],
    [468, 'SHIP LOST — FLARE — caught in open space. Rescue cost 150 cr + half cargo.', 'bad'],
    [430, 'CONTRACT COMPLETE — DATA HUNT: +300 cr. (6 done)', 'good'],
  ]);
  return G;
}

// ---- 2-route: route-planning frame, zoomed-out sector map ----
function shotRoute(seed) {
  const G = newGame(seed);
  G.screen = 'play';
  G.time = 372; // 06:12
  G.mapView = true;
  markSitesDone(G, 12);
  chartSystems(G, 3);
  G.contractsDone = 2;
  G.doneContracts = ['c01', 'c02'];
  // Active contract must read incomplete: RELIC SEEKER 0/1.
  G.activeContracts = [{ id: 'c06', acceptedAt: 341, deadlineAt: 941 }];
  G.earned = { credits: 900, ore: 48, ice: 22, data: 10, relics: 0 };
  G.res = { credits: 640, ore: 14, ice: 6, data: 4, relics: 0 };
  G.ship.fuel = 84;
  G.ship.hull = 100;
  G.flare = { nextIn: 118, warnIn: 0, active: 0, count: 1 };
  G.sector.starfallCount = 0;
  // Ship at the HELIX depot.
  const helix = G.sector.systems[0];
  placeShip(G, helix.x + 150, helix.y - 120, 0.3);
  G.cam.x = 2100;
  G.cam.y = 1400;
  const target = G.sector.sites.find((s) => s.system === 3 && s.res === 'data' && !s.done);
  G.target = { kind: 'site', obj: target, x: target.x, y: target.y };
  setLog(G, [
    [362, 'SCAN — 4 new sites revealed in range.', 'info'],
    [341, 'CONTRACT ACCEPTED — ORE HAUL (ore 20, +260 cr, 8 min).', 'info'],
    [312, 'SYSTEM CHARTED — KESTREL (orange dwarf). 3/12 systems.', 'good'],
    [270, 'DISCOVERED — Vega-104 (ore vein) · +14 ORE +40 cr. 12/60 sites.', 'good'],
  ]);
  return G;
}

// ---- 3-survey: the discovery PAYOFF (R1 critique) ----
// Old version stopped mid-survey (progress ring, no answer to "what did I
// find?"). This one is the second after the survey resolves: the relic
// cache is surveyed, the banner names the find + reward, and the find
// completes RELIC SEEKER — a discovery that changes the next move.
function shotSurvey(seed) {
  const G = newGame(seed);
  G.screen = 'play';
  G.time = 512; // 08:32
  // TALON (system 5) holds an ice world and NO depot, so the ship is
  // clearly out in the field (no "AT DEPOT" hint in this shot).
  // Target: TALON's relic cache, nearest TALON's ice world, so planet +
  // ship + surveyed site share one frame.
  const talon = G.sector.systems[5];
  const icePlanet = talon.planets.find((p) => p.kind === 'ice world') || talon.planets[0];
  const relics = G.sector.sites.filter((s) => s.system === 5 && s.res === 'relic' && !s.done);
  relics.sort((a, b) => dist(a.x, a.y, icePlanet.x, icePlanet.y) - dist(b.x, b.y, icePlanet.x, icePlanet.y));
  const target = relics[0];
  const skip = new Set([target.id]);
  markSitesDone(G, 21, skip);
  chartSystems(G, 5);
  // The survey just resolved: site done, relic banked, RELIC SEEKER 1/1.
  target.done = true;
  target.revealed = true;
  G.sitesSurveyed = 22;
  G.contractsDone = 4;
  G.doneContracts = ['c01', 'c02', 'c05', 'c06'];
  G.activeContracts = [{ id: 'c07', acceptedAt: 420, deadlineAt: 1320 }];
  G.upgrades = ['scanner', 'drill'];
  G.earned = { credits: 2350, ore: 90, ice: 70, data: 40, relics: 2 };
  G.res = { credits: 1230, ore: 20, ice: 24, data: 10, relics: 2 };
  G.ship.fuel = 71;
  G.ship.hull = 94;
  G.flare = { nextIn: 90, warnIn: 0, active: 0, count: 1 };
  G.sector.starfallCount = 1;
  placeShip(G, target.x - 60, target.y + 40, 0.9, 12, -6);
  // Stage the ice world next to the site so planet + ship + surveyed site
  // share one frame (the seeded planet can sit up to 700u away).
  icePlanet.x = target.x + 190;
  icePlanet.y = target.y - 140;
  // Nudge the frame down so ORISON's label clears the scan banner.
  G.cam.y = G.ship.y + 80;
  G.target = { kind: 'site', obj: target, x: target.x, y: target.y };
  G.fx.scan = { x: G.ship.x, y: G.ship.y, r: 420, max: 1050, t: 0.5 };
  // Score delta of this find: site +420, relic +2000, credits 250/10 = +25.
  G.fx.banner = { text: `${target.name} — RELIC CACHE SURVEYED`, sub: 'RELIC +250 cr · RELIC SEEKER 1/1 complete · score +2,445', t: 0.6 };
  setLog(G, [
    [505, `DISCOVERED — ${target.name} (relic cache) · RELIC +250 cr. 22/60 sites.`, 'good'],
    [505, 'CONTRACT COMPLETE — RELIC SEEKER: +500 cr. (4 done)', 'good'],
    [488, 'SCAN — 3 new sites revealed in range.', 'info'],
    [461, 'SYSTEM CHARTED — TALON (red giant). 5/12 systems.', 'good'],
    [430, 'STARFALL — the flare scattered 2 rich debris fields and cleared a lane.', 'good'],
  ]);
  return G;
}

// ---- 4-complete: Grand Survey results screen, full ledger ----
function shotComplete(seed) {
  const G = newGame(seed);
  G.time = 1620; // 27:00
  for (const site of G.sector.sites) {
    site.done = true;
    site.revealed = true;
  }
  G.sitesSurveyed = 60;
  for (const sys of G.sector.systems) sys.charted = true;
  G.systemsCharted = 12;
  G.contractsDone = 12;
  G.doneContracts = ['c01', 'c02', 'c03', 'c04', 'c05', 'c06', 'c07', 'c08', 'c09', 'c10', 'c11', 'c12'];
  G.upgrades = ['tank', 'engine', 'scanner', 'shields', 'cargo', 'drill', 'scoop', 'plating', 'beacon'];
  G.earned = { credits: 12400, ore: 420, ice: 380, data: 210, relics: 3 };
  G.res = { credits: 3200, ore: 0, ice: 0, data: 0, relics: 3 };
  // Continuity with the cover (1 rescue at 09:45): one more rescue happened
  // on the way to completion, so the frames read as one expedition.
  G.rescues = 2;
  G.sector.starfallCount = 4;
  G.complete = true;
  G.screen = 'results';
  setLog(G, [
    [1590, 'DISCOVERED — Kappa-214 (relic cache) · RELIC +250 cr. 60/60 sites.', 'good'],
    [1520, 'DISCOVERED — Sigma-108 (anomaly) · +12 DATA +90 cr. 58/60 sites.', 'good'],
    [1440, 'SYSTEM CHARTED — KEPLER-9 (deep field). 12/12 systems.', 'good'],
  ]);
  return G;
}

export function buildShot(name, seed = 7) {
  switch (name) {
    case 'cover': return shotCover(seed);
    case 'route': return shotRoute(seed);
    case 'survey': return shotSurvey(seed);
    case 'complete': return shotComplete(seed);
    default: throw new Error(`unknown shot: ${name}`);
  }
}

// Keep dist import used (route sanity for staged states).
export function shotSanity(G) {
  return G.sector.sites.every((s) => dist(s.x, s.y, 2100, 1400) < 3000);
}
