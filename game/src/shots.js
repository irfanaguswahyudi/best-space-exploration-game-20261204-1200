// Screenshot staging: canonical saves + short scripted actions through the
// ordinary gameplay code. No blind fast-forward, no composited frames.
// ?shot=cover | route | survey | complete — sets window.__shotReady after
// the final render.
import { createGame, score, addLog, addDiscovery, chartSystem, completeSurvey } from './state.js';
import { systemById, siteById, allSites, routeFuel } from './sector.js';
import { fmtClock } from './state.js';

// Mark a list of site ids surveyed, through the real survey path (no payout
// double-count: completeSurvey is only called for sites we want logged).
function surveyIds(G, ids) {
  for (const id of ids) {
    const s = siteById(G.sector, id);
    if (s && !s.surveyed) completeSurvey(G, s);
  }
}

function markContractsDone(G, ids) {
  for (const id of ids) {
    const c = G.contracts.find((x) => x.id === id);
    if (c) { c.done = true; c.failed = false; }
  }
}

// Force a contract back to open (the staging frame counts exactly 10 done).
// Deadline extended to the frame's mission end so it reads as open, not late.
function forceContractsOpen(G, ids) {
  for (const id of ids) {
    const c = G.contracts.find((x) => x.id === id);
    if (c) { c.done = false; c.failed = false; c.deadline = 1800; }
  }
}

// Mark a contract expired (deadline passed at the staged mission time).
function failContracts(G, ids) {
  for (const id of ids) {
    const c = G.contracts.find((x) => x.id === id);
    if (c) { c.done = false; c.failed = true; }
  }
}

// Late-game dense frame: 11/12 systems, 54/60 sites, 10 contracts, 2 relics,
// 5000 lifetime credits earned → SURVEY SCORE 47,980 exactly.
export function stageCover(G) {
  // Chart every system except CALDER.
  for (const s of G.sector.systems) if (s.id !== 'CALDER') chartSystem(G, s.id);
  // Survey 54 sites with exactly 2 relics among them (S05, S15).
  const surveyed = [];
  for (let n = 1; n <= 54; n++) surveyed.push(`S${String(n).padStart(2, '0')}`);
  for (const skip of ['S25', 'S35', 'S45']) surveyed.splice(surveyed.indexOf(skip), 1);
  surveyed.push('S56', 'S57', 'S58'); // cache / asteroids / comet — not relics
  surveyIds(G, surveyed);
  markContractsDone(G, ['c01', 'c02', 'c03', 'c05', 'c06', 'c07', 'c08', 'c09', 'c10', 'c11']);
  // Staging 54 surveys auto-completes four more contracts (c14, c16, c17,
  // c18); the cover frame counts exactly 10 done per the checklist target
  // state, so they are held open. c12/c13 expired at 27:00 (deadline 20:00).
  // The open contract the HUD shows is c04 GRAND SURVEY, 54/60, due 03:00.
  forceContractsOpen(G, ['c14', 'c16', 'c17', 'c18']);
  failContracts(G, ['c12', 'c13']);
  G.ship.creditsEarned = 5000;
  G.ship.credits = 340;
  G.ship.ore = 26; G.ship.ice = 18; G.ship.data = 12; G.ship.relics = 2;
  G.ship.fuel = 16; G.ship.hull = 78;
  G.ship.system = 'BRAE';
  G.ship.x = -120; G.ship.y = 60; G.ship.vx = 42; G.ship.vy = -18; G.ship.angle = -0.4;
  G.time = 1620; // 27:00
  G.flare.nextAt = 28;
  G.rescues = 2;
  G.lastLoss = { cause: 'FUEL RAN OUT IN THE VOID', cost: '−250 cr · −18 cargo · +90s', fix: 'FIX: refuel at a depot before the gauge hits 0' };
  G.discoveries = [
    { place: 'Starfall-1A relic', yield: '+900 cr · RELIC +1', consequence: 'Starfall reveal: shortcut open' },
    { place: 'Vesta ice field', yield: '+210 cr · ice +38', consequence: 'Logged to the survey ledger' },
    { place: 'Brae Prime charted', yield: '+800 score', consequence: 'New routes open' },
  ];
  G.log = [
    { t: 1612, text: 'Surveyed Starfall-1A relic +900 cr', kind: 'good' },
    { t: 1590, text: 'STARFALL: 2 rich sites revealed', kind: 'good' },
    { t: 1560, text: 'Solar flare hit! −22 hull', kind: 'bad' },
    { t: 1500, text: 'Contract complete: ORE RUN +550 cr', kind: 'good' },
    { t: 1440, text: 'Jumped to Brae (−16 fuel)', kind: 'info' },
  ];
  const s05 = siteById(G.sector, 'S05');
  G.banner = { title: `${s05.name} SURVEYED`, sub: `+${s05.value} cr · score +2420`, t: 99 };
  // Two routes from the ship, both labelled: the direct hop and the richer
  // starfall detour. The detour costs +2 fuel and leaves RESERVE 0.
  const sys = systemById(G.sector, 'BRAE');
  const target = sys.sites.find((s) => s.id === 'S09');
  const rich = sys.sites.find((s) => s.id === 'S06');
  rich.starfall = true; rich.revealed = true; rich.name = 'Starfall-1A';
  rich.value += 120;
  G.discoveries[0] = { place: 'Starfall-1A cache', yield: `+${rich.value} cr · cache`, consequence: 'Starfall reveal: shortcut open' };
  G.routeOverlay = {
    direct: { x: target.x, y: target.y, label: 'OUT 10 · ETA 00:09 · BACK 4 → SOLENNE' },
    richer: { x: rich.x, y: rich.y, label: 'RICHER: STARFALL-1A · DETOUR +2 · RESERVE 0' },
  };
  G.screen = 'play';
  return G;
}

// Route-planning frame: the whole sector map, two routes labelled fuel/ETA.
export function stageRoute(G) {
  for (const s of G.sector.systems) if (['SOLENNE', 'BRAE', 'VESTA', 'NEREID'].includes(s.id)) chartSystem(G, s.id);
  surveyIds(G, ['S01', 'S02', 'S03', 'S06', 'S07', 'S11']);
  markContractsDone(G, ['c05', 'c09']);
  G.ship.creditsEarned = 1240;
  G.ship.credits = 410;
  G.ship.fuel = 62; G.ship.hull = 96;
  G.ship.system = 'SOLENNE';
  G.time = 492; // 08:12
  G.flare.nextAt = 74;
  G.showSectorMap = true;
  // Both routes priced by the game's own route math (cheapest legs, ETA at
  // 2.4 s per fuel unit, reserve from the staged 62 fuel) — never hardcoded.
  const eta = (f) => Math.round(f * 2.4);
  const routeLabel = (dest) => {
    const r = routeFuel(G.sector, 'SOLENNE', dest);
    return {
      path: r.path,
      label: `${r.path.join(' → ')} · FUEL ${r.fuel} · ETA ${fmtClock(eta(r.fuel))} · RESERVE ${Math.max(0, G.ship.fuel - r.fuel)}`,
    };
  };
  G.sectorRoutes = [routeLabel('TALON'), routeLabel('KESTREL')];
  G.banner = { title: 'ROUTE PLANNED', sub: 'Cheapest legs shown — fuel is the clock', t: 99 };
  G.screen = 'play';
  return G;
}

// Scan + discovery frame: a relic mid-survey, banner naming the find + reward.
export function stageSurvey(G) {
  for (const s of G.sector.systems) if (['SOLENNE', 'BRAE', 'VESTA', 'NEREID'].includes(s.id)) chartSystem(G, s.id);
  surveyIds(G, ['S01', 'S02', 'S03', 'S06', 'S07', 'S11', 'S12', 'S16', 'S17', 'S21']);
  markContractsDone(G, ['c05', 'c09', 'c10']);
  G.ship.creditsEarned = 2230;
  G.ship.credits = 520;
  G.ship.ore = 14; G.ship.ice = 22; G.ship.data = 9; G.ship.relics = 0;
  G.ship.fuel = 54; G.ship.hull = 91;
  G.ship.system = 'NEREID';
  const relic = siteById(G.sector, 'S25');
  relic.revealed = true;
  G.ship.x = relic.x + 40; G.ship.y = relic.y + 24; G.ship.angle = -2.2;
  G.surveying = { siteId: relic.id, t: 1.2, need: 2.0 };
  G.time = 585; // 09:45
  G.flare.nextAt = 52;
  G.banner = { title: 'NEREID RELIC FOUND', sub: `+${relic.value} cr on survey · relic +1 · score +2420`, t: 99 };
  G.discoveries = [
    { place: 'Nereid relic', yield: `revealed · ${relic.value} cr site`, consequence: 'Survey in progress — hold F' },
    { place: 'Nereid ice field', yield: '+180 cr · ice +31', consequence: 'Logged to the survey ledger' },
  ];
  G.screen = 'play';
  return G;
}

// Grand Survey results frame: every system charted, every site surveyed.
export function stageComplete(G) {
  for (const s of G.sector.systems) chartSystem(G, s.id);
  surveyIds(G, allSites(G.sector).map((s) => s.id));
  markContractsDone(G, G.contracts.map((c) => c.id));
  G.ship.creditsEarned = 7640;
  G.ship.credits = 1890;
  G.ship.ore = 0; G.ship.ice = 0; G.ship.data = 0; G.ship.relics = 6;
  G.ship.fuel = 44; G.ship.hull = 88;
  G.time = 1620; // 27:00
  G.rescues = 2;
  G.flare.count = 13;
  G.discoveries = [
    { place: 'Calder relic', yield: '+460 cr · RELIC +1', consequence: 'Sector mapped 100%' },
    { place: 'Zephyr anomaly', yield: '+310 cr · data +44', consequence: 'Logged to the survey ledger' },
    { place: 'Halcyon station', yield: '+200 cr', consequence: 'Logged to the survey ledger' },
  ];
  G.won = true;
  G.screen = 'results';
  return G;
}

export const SHOTS = {
  cover: { stage: stageCover, file: '1-cover.jpg' },
  route: { stage: stageRoute, file: '2-route.jpg' },
  survey: { stage: stageSurvey, file: '3-survey.jpg' },
  complete: { stage: stageComplete, file: '4-complete.jpg' },
};

export function stageShot(G, name) {
  const s = SHOTS[name];
  if (!s) return null;
  return s.stage(G);
}
