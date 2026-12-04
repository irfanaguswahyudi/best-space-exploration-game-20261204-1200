// STARFALL PROSPECTOR — Node logic tests (no browser).
// Sector determinism, score math, depot safety, contract pool, rescue
// costs, starfall spawn, win condition. Run: node sim-test.mjs
import { buildSector, depotPos, dist } from './game/src/sector.js';
import { newGame, scoreParts, contractProgress, contractDef } from './game/src/state.js';
import { availableContracts } from './game/src/economy.js';
import { loseShip } from './game/src/physics.js';
import { CFG } from './game/src/config.js';

let failures = [];
function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) failures.push(name);
}

// 1. Sector determinism: same seed => identical sector JSON.
const a = buildSector(7);
const b = buildSector(7);
check('sector: deterministic for seed 7', JSON.stringify(a) === JSON.stringify(b));
const c = buildSector(8);
check('sector: seed 8 differs', JSON.stringify(a) !== JSON.stringify(c));

// 2. Exact content counts.
check('sector: 12 systems', a.systems.length === 12);
check('sector: 24 planets', a.systems.reduce((n, s) => n + s.planets.length, 0) === 24);
check('sector: 60 sites', a.sites.length === 60);
check('sector: 5 sites per system', a.systems.every((s) => a.sites.filter((x) => x.system === s.id).length === 5));
check('sector: 4 outposts', a.systems.filter((s) => s.outpost).length === 4);
check('sector: 5 asteroid fields', a.asteroids.length === 14 + 18 + 12 + 16 + 12);
check('sector: 420 background stars', a.stars.length === 420);

// 3. Depot safety: no planet within 180u of any depot pad.
let worst = Infinity;
for (const sys of a.systems) {
  if (!sys.outpost) continue;
  const dp = depotPos(sys);
  for (const p of sys.planets) worst = Math.min(worst, dist(dp.x, dp.y, p.x, p.y));
}
check('sector: no planet on a depot pad', worst >= 180, `closest planet-depot ${worst.toFixed(0)}u`);

// 4. Score math (the late-game cover numbers).
const G = newGame(7);
G.systemsCharted = 11; G.sitesSurveyed = 54; G.contractsDone = 10;
G.earned.relics = 2; G.earned.credits = 5000;
const parts = scoreParts(G);
const total = parts.systems + parts.sites + parts.contracts + parts.relics + parts.credits;
check('score: parts add to 47,980', total === 47980, `got ${total} (${JSON.stringify(parts)})`);
check('score: weights 800/420/1200/2000/÷10', parts.systems === 8800 && parts.sites === 22680 && parts.contracts === 12000 && parts.relics === 4000 && parts.credits === 500);

// 5. Contract pool: already-satisfied contracts are not offered.
const G2 = newGame(7);
G2.systemsCharted = 2; // c01 CHART HELIX (systems 1) is already satisfied
const avail = availableContracts(G2);
check('contracts: satisfied c01 not offered', !avail.some((x) => x.id === 'c01'), `offered: ${avail.map((x) => x.id).join(',')}`);
check('contracts: first offered is c02', avail[0]?.id === 'c02');

// 6. Rescue is never free: credits + half cargo + 90 s.
const G3 = newGame(7);
G3.res.credits = 500; G3.res.ore = 20; G3.res.ice = 10; G3.res.data = 8;
G3.time = 1000; G3.ship.hull = 0;
loseShip(G3, 'FUEL RAN OUT IN THE VOID');
check('rescue: costs 150 cr', G3.res.credits === 350, `credits ${G3.res.credits}`);
check('rescue: halves cargo', G3.res.ore === 10 && G3.res.ice === 5 && G3.res.data === 4);
check('rescue: +90 s mission time', G3.time === 1090);
check('rescue: respawns at depot with 50 fuel / 60 hull', G3.ship.fuel === CFG.FUEL_RESCUE && G3.ship.hull === CFG.HULL_RESCUE);
check('rescue: recorded in history', G3.rescues === 1 && G3.lastLoss?.cause === 'FUEL RAN OUT IN THE VOID');

// 7. Fuel economy: full thrust + life support burns 1.75/s.
const burn = CFG.FUEL_BURN_THRUST + CFG.FUEL_BURN_LIFE;
check('fuel: burn 1.75/s at full thrust', Math.abs(burn - 1.75) < 1e-9, `burn ${burn}/s`);

// 8. Contract progress reads the lifetime ledger.
const G4 = newGame(7);
G4.earned.ore = 20;
check('contracts: ledger progress for ORE HAUL', contractProgress(G4, contractDef('c03')) === 20);

console.log(failures.length === 0 ? 'SIM-TEST: ALL PASS' : `SIM-TEST: ${failures.length} FAILURES: ${failures.join(', ')}`);
process.exit(failures.length === 0 ? 0 : 1);
