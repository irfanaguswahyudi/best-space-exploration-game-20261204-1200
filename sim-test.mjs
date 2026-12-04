// STARFALL PROSPECTOR — simulation tests (Node, no browser).
// 21 checks over the pure modules: sector, state, physics, nav, scan,
// economy, hazards. Run: node sim-test.mjs  (exit 0 = 21/21).
import { SYSTEMS, EDGES, CONTRACTS, UPGRADES } from './game/src/config.js';
import { makeRng } from './game/src/random.js';
import { buildSector, legFuel, routeFuel, systemById, siteById, allSites, nearestDepot } from './game/src/sector.js';
import { createGame, score, chartSystem, completeSurvey, maxFuel, rescue, loseShip, checkContracts } from './game/src/state.js';
import { stepShip, damageHull } from './game/src/physics.js';
import { jump, refuel } from './game/src/nav.js';
import { scanPulse, surveyTarget, stepSurvey } from './game/src/scan.js';
import { sellAll, buyUpgrade } from './game/src/economy.js';
import { stepFlare, resolveOutcomes } from './game/src/hazards.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`  PASS ${name}`); }
  else { fail++; console.log(`  FAIL ${name} ${detail}`); }
}

const sector = buildSector(20261204);

// 1. Sector counts.
check('sector: 12 systems / 24 planets / 60 sites',
  sector.systems.length === 12 &&
  sector.systems.every((s) => s.planets.length === 2) &&
  allSites(sector).length === 60);
// 2. Graph connected, 18 edges.
{
  const seen = new Set(['SOLENNE']);
  const q = ['SOLENNE'];
  while (q.length) {
    for (const n of sector.adjacency[q.pop()] || []) if (!seen.has(n)) { seen.add(n); q.push(n); }
  }
  check('sector: graph connected, 18 edges', seen.size === 12 && EDGES.length === 18);
}
// 3. Depots + relics.
check('sector: 4 depots, 6 relics',
  sector.systems.filter((s) => s.depot).length === 4 &&
  allSites(sector).filter((s) => s.type === 'relic').length === 6);
// 4. Leg fuel symmetric, route exists to the far system.
check('nav: legFuel symmetric, route SOLENNE->CALDER exists',
  legFuel(sector, 'SOLENNE', 'BRAE') === legFuel(sector, 'BRAE', 'SOLENNE') &&
  routeFuel(sector, 'SOLENNE', 'CALDER') !== null &&
  routeFuel(sector, 'SOLENNE', 'CALDER').fuel > 0);
// 5. RNG deterministic.
{
  const a = makeRng(42), b = makeRng(42);
  const seq = (r) => [r.next(), r.next(), r.next(), r.next(), r.next()].join(',');
  check('random: same seed, same sequence', seq(a) === seq(b));
}
// 6. Fresh state defaults.
{
  const G = createGame();
  check('state: fresh game at SOLENNE, fuel 100, hull 100, time 0',
    G.ship.system === 'SOLENNE' && G.ship.fuel === 100 && G.ship.hull === 100 && G.time === 0 && G.screen === 'title');
}
// 7. Score starts at 800 (home system SOLENNE charted); charting BRAE adds
// +800 and completes c09 CHART BRAE (+1200 contract, +300 cr = +30 score).
{
  const G = createGame();
  const s0 = score(G).total;
  chartSystem(G, 'BRAE');
  check('state: score 800 at start, chart BRAE -> 2830', s0 === 800 && score(G).total === 2830);
}
// 8. Survey is one-time and yields by type (returns credits; 0 when repeated).
{
  const G = createGame();
  G.screen = 'play';
  const site = siteById(G.sector, 'S01'); // anomaly -> data
  site.revealed = true;
  G.ship.x = site.x; G.ship.y = site.y; // within survey range
  const first = completeSurvey(G, site);
  const second = completeSurvey(G, site);
  check('state: survey one-time, anomaly yields data',
    typeof first === 'number' && first > 0 && second === 0 && G.ship.data > 0 && site.surveyed);
}
// 9. Contract c01 (NINE SYSTEMS, chart 9) completes at 9 charts.
{
  const G = createGame();
  G.screen = 'play';
  for (const id of ['BRAE', 'VESTA', 'TALON', 'NEREID', 'KESTREL', 'ORPHEUS', 'LYRA', 'MERIDIAN', 'HALCYON']) chartSystem(G, id);
  const c = G.contracts.find((x) => x.id === 'c01');
  check('state: contract c01 completes at 9 charts', c.done === true);
}
// 10. Sell pricing: ore 3, ice 2, data 5 (start credits 120 -> 170).
{
  const G = createGame();
  G.ship.ore = 10; G.ship.ice = 5; G.ship.data = 2;
  const r = sellAll(G);
  check('economy: sellAll pays 3/2/5 per unit', r.ok && r.gain === 50 && G.ship.credits === 170);
}
// 11. Upgrade u1: costs 180, maxFuel becomes 150, returns true.
{
  const G = createGame();
  G.ship.credits = 1000;
  const r = buyUpgrade(G, 'u1');
  check('economy: buyUpgrade u1 costs 180, maxFuel 150',
    r === true && G.ship.credits === 820 && maxFuel(G) === 150);
}
// 12. Jump to an adjacent system works.
{
  const G = createGame();
  const before = G.ship.fuel;
  const r = jump(G, 'BRAE');
  check('nav: jump SOLENNE->BRAE ok, fuel spent',
    r.ok && G.ship.system === 'BRAE' && G.ship.fuel < before);
}
// 13. Jump to a non-adjacent system is rejected.
{
  const G = createGame();
  const r = jump(G, 'TALON');
  check('nav: jump SOLENNE->TALON rejected (no direct route)', !r.ok && G.ship.system === 'SOLENNE');
}
// 14. Jump with too little fuel is rejected.
{
  const G = createGame();
  G.ship.fuel = 1;
  const r = jump(G, 'BRAE');
  check('nav: jump with 1 fuel rejected', !r.ok && G.ship.system === 'SOLENNE');
}
// 15. Refuel pricing 4/unit; insufficient credits rejected.
{
  const G = createGame();
  G.ship.fuel = 50; G.ship.credits = 1000;
  const ok = refuel(G, 10);
  const poor = createGame();
  poor.ship.fuel = 50; poor.ship.credits = 10;
  const no = refuel(poor, 10);
  check('nav: refuel 10 costs 40 cr; poor ship rejected',
    ok.ok && G.ship.fuel === 60 && G.ship.credits === 960 && !no.ok);
}
// 16. Flare warning fires 30 s before the first hit (first flare at 90 s).
{
  const G = createGame();
  G.screen = 'play';
  let warned = false;
  for (let i = 0; i < 60; i++) if (stepFlare(G, 1) === 'warn') warned = true;
  check('hazards: flare warning at 30s to first hit', warned && G.flare.nextAt === 30);
}
// 17. Flare hit in the open costs 22 hull (ship moved away from the depot).
{
  const G = createGame();
  G.screen = 'play';
  G.ship.x = 0; G.ship.y = 0; // far from the depot pad: unsheltered
  for (let i = 0; i < 90; i++) stepFlare(G, 1);
  check('hazards: flare hit unsheltered, hull 78', G.flare.count === 1 && G.ship.hull === 78);
}
// 18. Thrust burns fuel and drift persists after thrust stops.
{
  const G = createGame();
  G.screen = 'play';
  stepShip(G, { up: true, down: false, left: false, right: false }, 1);
  const fuelAfter = G.ship.fuel;
  const speedAfter = Math.hypot(G.ship.vx, G.ship.vy);
  stepShip(G, { up: false, down: false, left: false, right: false }, 1);
  const speedCoast = Math.hypot(G.ship.vx, G.ship.vy);
  check('physics: thrust burns fuel, drift persists',
    fuelAfter < 100 && speedAfter > 0 && speedCoast > 0 && speedCoast < speedAfter + 1);
}
// 19. Collision with a planet at speed damages the hull.
{
  const G = createGame();
  G.screen = 'play';
  const p = systemById(G.sector, 'SOLENNE').planets[0];
  // Start just outside the planet, flying into it.
  G.ship.x = p.x + p.radius + 20; G.ship.y = p.y;
  G.ship.vx = -120; G.ship.vy = 0;
  // Two steps: the first closes the gap, the second registers the impact
  // (the collision check runs before the position update in one step).
  stepShip(G, { up: false, down: false, left: false, right: false }, 0.25);
  stepShip(G, { up: false, down: false, left: false, right: false }, 0.25);
  check('physics: planet collision at speed damages hull', G.ship.hull < 100);
}
// 20. Rescue on empty fuel: costs credits + HALF the cargo, relocates to a
// depot, fuel 50%.
{
  const G = createGame();
  G.screen = 'play';
  G.ship.credits = 500; G.ship.ore = 10; G.ship.fuel = 0; G.ship.vx = 0; G.ship.vy = 0;
  const r = resolveOutcomes(G);
  check('hazards: rescue costs 250 + half cargo, depot, fuel 50',
    r === 'rescued' && G.ship.credits === 250 && G.ship.ore === 5 &&
    G.ship.fuel === 50 && systemById(G.sector, G.ship.system).depot && G.rescues === 1);
}
// 21. Hull 0 loses the ship with a WHY and a FIX.
{
  const G = createGame();
  G.screen = 'play';
  damageHull(G, 200, 'TEST IMPACT');
  const r = resolveOutcomes(G);
  check('state: hull 0 loses ship with WHY + FIX',
    r === 'lost' && G.over === true && G.screen === 'lost' &&
    typeof G.lastLoss.cause === 'string' && typeof G.lastLoss.fix === 'string' &&
    G.lastLoss.fix.startsWith('FIX:'));
}

console.log(`\nsim-test: ${pass}/21 passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
