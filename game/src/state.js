// STARFALL PROSPECTOR — the one authoritative game state + ledger.
// Normal play, score, logs, results, saves and all four staged screenshots
// are all driven from this object. Nothing else holds game truth.
import { CFG, UPGRADES, CONTRACTS } from './config.js';
import { buildSector } from './sector.js';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'starfall-prospector-save-v1';

export function newGame(seed = 7) {
  const sector = buildSector(seed);
  const home = sector.systems[0];
  return {
    version: SAVE_VERSION,
    seed,
    sector,
    // Ship.
    ship: {
      x: home.x + 60, y: home.y + 120, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: CFG.FUEL_TANK, fuelMax: CFG.FUEL_TANK,
      hull: CFG.HULL_MAX, hullMax: CFG.HULL_MAX,
      cargoMax: 40,
    },
    // Resources + lifetime ledger (score uses lifetime, never current bank).
    res: { credits: CFG.START_CREDITS, ore: 0, ice: 0, data: 0, relics: 0 },
    earned: { credits: 0, ore: 0, ice: 0, data: 0, relics: 0 },
    // Progress.
    systemsCharted: 0,
    sitesSurveyed: 0,
    contractsDone: 0,
    // Contracts: {id, acceptedAt (mission s), deadlineAt} for active ones.
    activeContracts: [],
    doneContracts: [],
    failedContracts: [],
    upgrades: [],
    // Time.
    time: 0, // mission clock, seconds (pauses in menus)
    // Hazards.
    flare: { nextIn: CFG.FLARE_PERIOD, warnIn: 0, active: false, count: 0 },
    // Recovery ledger — the WHY + FIX history.
    rescues: 0,
    lastLoss: null, // {cause, cost, fix, at}
    losses: [],
    // Discovery / event log (newest first, capped).
    log: [],
    // Transient visuals (not saved).
    fx: { scan: null, banner: null, shake: 0, thrust: 0, survey: null },
    scanCooldown: 0,
    // Flow.
    screen: 'title', // title | play | help | results | gameover
    paused: false,
    complete: false,
    // Navigation target (site/planet/outpost id) + route readout.
    target: null,
    // Camera (world coords of viewport centre).
    cam: { x: home.x + 60, y: home.y + 120 },
  };
}

export function logEvent(G, text, kind = 'info') {
  G.log.unshift({ t: G.time, text, kind });
  if (G.log.length > 14) G.log.length = 14;
}

export function scoreParts(G) {
  const systems = G.systemsCharted * CFG.SCORE_SYSTEM;
  const sites = G.sitesSurveyed * CFG.SCORE_SITE;
  const contracts = G.contractsDone * CFG.SCORE_CONTRACT;
  const relics = G.earned.relics * CFG.SCORE_RELIC;
  const credits = Math.floor(G.earned.credits / CFG.SCORE_CREDIT_DIV);
  return { systems, sites, contracts, relics, credits, total: systems + sites + contracts + relics + credits };
}

export function progress(G) {
  return {
    systems: G.systemsCharted, systemsTotal: CFG.SYSTEMS,
    sites: G.sitesSurveyed, sitesTotal: CFG.SITES_TOTAL,
    pct: Math.round(((G.systemsCharted / CFG.SYSTEMS) * 0.4 + (G.sitesSurveyed / CFG.SITES_TOTAL) * 0.6) * 100),
  };
}

export function hasUpgrade(G, id) {
  return G.upgrades.includes(id);
}

export function upgradeDef(id) {
  return UPGRADES.find((u) => u.id === id);
}

export function contractDef(id) {
  return CONTRACTS.find((c) => c.id === id);
}

// Goal progress for a contract, from the ledger (never from live cargo alone:
// delivered goods stay counted even after they are sold).
export function contractProgress(G, def) {
  switch (def.goal) {
    case 'systems': return G.systemsCharted;
    case 'sites': return G.sitesSurveyed;
    case 'ore': return G.earned.ore;
    case 'ice': return G.earned.ice;
    case 'data': return G.earned.data;
    case 'relics': return G.earned.relics;
    default: return 0;
  }
}

// Serialize for save (transient fx + camera dropped).
export function serialize(G) {
  const { fx, ...rest } = G;
  return JSON.stringify({ ...rest, fx: undefined, savedAt: Date.now() });
}

export function deserialize(json) {
  try {
    const data = JSON.parse(json);
    if (!data || data.version !== SAVE_VERSION || !data.sector) return null;
    const G = newGame(data.seed);
    Object.assign(G, data);
    G.fx = { scan: null, banner: null, shake: 0, thrust: 0, survey: null };
    G.paused = false;
    return G;
  } catch {
    return null;
  }
}
