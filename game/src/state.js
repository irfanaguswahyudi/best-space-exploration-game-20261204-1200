// ONE authoritative game state + ledger. Pure logic: no DOM, no canvas,
// so the sim test can drive it in Node. The browser only renders it.
import { SEED, FUEL_MAX, HULL_MAX, CARGO_MAX, SCORE, CONTRACTS, UPGRADES, RESCUE_COST_CREDITS, RESCUE_FUEL } from './config.js';
import { buildSector, systemById, siteById, allSites, countCharted, countSurveyed, nearestDepot } from './sector.js';

export function createGame(seed = SEED) {
  const sector = buildSector(seed);
  const home = systemById(sector, 'SOLENNE');
  home.charted = true;
  return {
    seed,
    sector,
    screen: 'title', // title | play | pause | results | lost
    time: 0, // mission seconds
    ship: {
      system: 'SOLENNE', x: -560, y: -300, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: FUEL_MAX, hull: HULL_MAX, cargo: 0,
      ore: 0, ice: 0, data: 0, relics: 0,
      credits: 120, creditsEarned: 0,
      upgrades: [],
    },
    log: [], // {t, text, kind}
    discoveries: [], // newest first, {place, yield, consequence}
    contracts: CONTRACTS.map((c) => ({ ...c, done: false, failed: false, active: false })),
    rescues: 0,
    lastLoss: null, // {cause, cost, fix}
    flare: { nextAt: 90, warnAt: 60, active: false, sheltered: false, count: 0 },
    scan: { pulse: 0, pulseMax: 0 },
    surveying: null, // {siteId, t}
    banner: null, // {title, sub, t}
    docked: false,
    won: false,
    over: false,
    stats: { jumps: 0, scans: 0, surveyed: 0, contractsDone: 0 },
  };
}

export function fmtClock(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function addLog(G, text, kind = 'info') {
  G.log.unshift({ t: G.time, text, kind });
  if (G.log.length > 40) G.log.length = 40;
}

export function addDiscovery(G, place, yieldText, consequence) {
  G.discoveries.unshift({ place, yield: yieldText, consequence });
  if (G.discoveries.length > 6) G.discoveries.length = 6;
}

export function score(G) {
  const systems = countCharted(G.sector);
  const sites = countSurveyed(G.sector);
  const contracts = G.contracts.filter((c) => c.done).length;
  const relics = allSites(G.sector).filter((s) => s.surveyed && s.type === 'relic').length;
  const total = systems * SCORE.system + sites * SCORE.site + contracts * SCORE.contract
    + relics * SCORE.relic + Math.floor(G.ship.creditsEarned / 10);
  return { total, systems, sites, contracts, relics, credits: Math.floor(G.ship.creditsEarned / 10) };
}

export function addCredits(G, n, why) {
  G.ship.credits += n;
  if (n > 0) G.ship.creditsEarned += n;
  if (why) addLog(G, `${n >= 0 ? '+' : ''}${n} cr — ${why}`, n >= 0 ? 'good' : 'bad');
}

export function chartSystem(G, id) {
  const s = systemById(G.sector, id);
  if (!s || s.charted) return false;
  s.charted = true;
  addLog(G, `Charted ${s.name} system`, 'good');
  addDiscovery(G, `${s.name} charted`, '+800 score', 'New routes open');
  checkContracts(G);
  return true;
}

export function completeSurvey(G, site) {
  if (site.surveyed) return 0;
  site.surveyed = true;
  const mult = G.ship.upgrades.includes('u6') ? 1.5 : 1;
  const yieldOre = site.type === 'wreck' || site.type === 'asteroid field' ? Math.round(site.value * 0.4 * mult) : 0;
  const yieldIce = site.type === 'ice field' || site.type === 'comet' ? Math.round(site.value * 0.4 * mult) : 0;
  const yieldData = site.type === 'anomaly' || site.type === 'beacon' ? Math.round(site.value * 0.4 * mult) : 0;
  const yieldRelic = site.type === 'relic' ? 1 : 0;
  const credits = Math.round(site.value * mult);
  G.ship.ore = Math.min(CARGO_MAX, G.ship.ore + yieldOre);
  G.ship.ice = Math.min(CARGO_MAX, G.ship.ice + yieldIce);
  G.ship.data = Math.min(CARGO_MAX, G.ship.data + yieldData);
  G.ship.relics += yieldRelic;
  addCredits(G, credits, `Surveyed ${site.name}`);
  const parts = [];
  if (yieldOre) parts.push(`ore +${yieldOre}`);
  if (yieldIce) parts.push(`ice +${yieldIce}`);
  if (yieldData) parts.push(`data +${yieldData}`);
  if (yieldRelic) parts.push('RELIC +1');
  addDiscovery(G, site.name, `+${credits} cr · ${parts.join(' · ') || 'surveyed'}`,
    site.starfall ? 'Starfall reveal: shortcut open' : 'Logged to the survey ledger');
  addLog(G, `Surveyed ${site.name} (${site.type}) +${credits} cr`, 'good');
  G.stats.surveyed++;
  const delta = 420 + (site.type === 'relic' ? 2000 : 0);
  G.banner = { title: `${site.name} SURVEYED`, sub: `+${credits} cr · score +${delta}`, t: 3.5 };
  checkContracts(G);
  checkWin(G);
  return credits;
}

export function contractProgress(G, c) {
  switch (c.kind) {
    case 'chart': return countCharted(G.sector);
    case 'survey': return countSurveyed(G.sector);
    case 'relic': return allSites(G.sector).filter((s) => s.surveyed && s.type === 'relic').length;
    case 'ice': return G.ship.ice;
    case 'ore': return G.ship.ore;
    case 'data': return G.ship.data;
    case 'chartSystem': return systemById(G.sector, c.target)?.charted ? 1 : 0;
    case 'reach': return G.ship.system === c.target ? 1 : 0;
    case 'starfall': return allSites(G.sector).filter((s) => s.surveyed && s.starfall).length;
    case 'wreck': return allSites(G.sector).filter((s) => s.surveyed && s.type === 'wreck').length;
    case 'anomaly': return allSites(G.sector).filter((s) => s.surveyed && s.type === 'anomaly').length;
    default: return 0;
  }
}

export function contractDone(G, c) {
  const need = c.kind === 'chartSystem' || c.kind === 'reach' ? 1 : c.target;
  return contractProgress(G, c) >= need;
}

export function checkContracts(G) {
  for (const c of G.contracts) {
    if (c.done || c.failed) continue;
    if (G.time > c.deadline) { c.failed = true; addLog(G, `Contract ${c.name} expired`, 'bad'); continue; }
    if (contractDone(G, c)) {
      c.done = true;
      addCredits(G, c.reward, `Contract ${c.name} complete`);
      addLog(G, `Contract complete: ${c.name} +${c.reward} cr`, 'good');
      G.stats.contractsDone++;
    }
  }
}

export function buyUpgrade(G, id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u || G.ship.upgrades.includes(id)) return false;
  if (G.ship.credits < u.cost) return false;
  G.ship.credits -= u.cost;
  G.ship.upgrades.push(id);
  addLog(G, `Upgrade bought: ${u.name} −${u.cost} cr`, 'good');
  return true;
}

export function maxFuel(G) { return FUEL_MAX + (G.ship.upgrades.includes('u1') ? 50 : 0); }
export function maxHull(G) { return HULL_MAX + (G.ship.upgrades.includes('u4') ? 40 : 0); }
export function scanRange(G) { return 260 * (G.ship.upgrades.includes('u3') ? 1.6 : 1); }

export function rescue(G) {
  const cost = Math.min(G.ship.credits, RESCUE_COST_CREDITS);
  G.ship.credits -= cost;
  const lostCargo = Math.floor((G.ship.ore + G.ship.ice + G.ship.data) / 2);
  G.ship.ore = Math.floor(G.ship.ore / 2);
  G.ship.ice = Math.floor(G.ship.ice / 2);
  G.ship.data = Math.floor(G.ship.data / 2);
  G.ship.fuel = Math.round(maxFuel(G) * RESCUE_FUEL / 100);
  G.ship.vx = 0; G.ship.vy = 0;
  G.time += 90; // rescue costs time too — never free transport
  const near = nearestDepot(G.sector, G.ship.system);
  const depot = near ? systemById(G.sector, near.system) : systemById(G.sector, 'SOLENNE');
  G.ship.system = depot.id;
  G.ship.x = depot.depot.x; G.ship.y = depot.depot.y;
  G.rescues++;
  G.lastLoss = { cause: 'FUEL RAN OUT IN THE VOID', cost: `−${cost} cr · −${lostCargo} cargo · +90s`, fix: 'FIX: refuel at a depot before the gauge hits 0' };
  addLog(G, `Rescued to ${depot.name} — cost ${cost} cr`, 'bad');
  addDiscovery(G, 'Rescue', `−${cost} cr`, 'Never free transport');
}

export function loseShip(G, cause, fix) {
  G.over = true;
  G.screen = 'lost';
  G.lastLoss = { cause, cost: 'Ship lost', fix };
  addLog(G, `SHIP LOST — ${cause}`, 'bad');
}

export function checkWin(G) {
  if (G.won) return;
  if (countCharted(G.sector) === 12 && countSurveyed(G.sector) === 60) {
    G.won = true;
    G.screen = 'results';
    addLog(G, 'GRAND SURVEY complete — sector mapped 100%', 'good');
  }
}

// Versioned save (v1). Only the ledger + ship + flags, never functions.
export function serializeSave(G) {
  return JSON.stringify({
    v: 1, seed: G.seed, time: G.time,
    ship: G.ship, rescues: G.rescues, lastLoss: G.lastLoss,
    contracts: G.contracts.map((c) => ({ id: c.id, done: c.done, failed: c.failed })),
    charted: G.sector.systems.filter((s) => s.charted).map((s) => s.id),
    surveyed: allSites(G.sector).filter((s) => s.surveyed).map((s) => s.id),
    revealed: allSites(G.sector).filter((s) => s.revealed).map((s) => s.id),
    log: G.log.slice(0, 12), discoveries: G.discoveries.slice(0, 6),
    flareCount: G.flare.count,
  });
}

export function applySave(G, json) {
  try {
    const d = JSON.parse(json);
    if (d.v !== 1) return false;
    G.time = d.time; G.ship = d.ship; G.rescues = d.rescues; G.lastLoss = d.lastLoss;
    G.log = d.log || []; G.discoveries = d.discoveries || [];
    G.flare.count = d.flareCount || 0;
    for (const c of G.contracts) {
      const s = d.contracts.find((x) => x.id === c.id);
      if (s) { c.done = s.done; c.failed = s.failed; }
    }
    for (const id of d.charted || []) { const s = systemById(G.sector, id); if (s) s.charted = true; }
    for (const id of d.surveyed || []) { const s = siteById(G.sector, id); if (s) s.surveyed = true; }
    for (const id of d.revealed || []) { const s = siteById(G.sector, id); if (s) s.revealed = true; }
    return true;
  } catch { return false; }
}
