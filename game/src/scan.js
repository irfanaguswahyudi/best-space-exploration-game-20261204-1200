// Scanning and surveying: the scan pulse answers, a discovery lands.
// Survey is a channel: hold near a revealed site until it completes.
import { SCAN_RANGE, SURVEY_RANGE, SURVEY_TIME } from './config.js';
import { systemById, allSites } from './sector.js';
import { completeSurvey, addLog, scanRange } from './state.js';

export function scanPulse(G) {
  const sys = systemById(G.sector, G.ship.system);
  if (!sys) return 0;
  const range = scanRange(G);
  G.scan.pulse = 1; G.scan.pulseMax = range;
  G.stats.scans++;
  let found = 0;
  for (const s of sys.sites) {
    if (s.revealed) continue;
    const d = Math.hypot(s.x - G.ship.x, s.y - G.ship.y);
    if (d <= range) { s.revealed = true; found++; }
  }
  if (found > 0) addLog(G, `Scan pulse: ${found} site${found > 1 ? 's' : ''} revealed`, 'good');
  else addLog(G, 'Scan pulse: nothing new in range');
  return found;
}

// Nearest revealed, unsurveyed site within survey range.
export function surveyTarget(G) {
  const sys = systemById(G.sector, G.ship.system);
  if (!sys) return null;
  let best = null, bd = Infinity;
  for (const s of sys.sites) {
    if (!s.revealed || s.surveyed) continue;
    const d = Math.hypot(s.x - G.ship.x, s.y - G.ship.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best && bd <= SURVEY_RANGE ? best : null;
}

// Advance a survey channel by dt seconds. Returns the site when it completes.
export function stepSurvey(G, dt) {
  const target = surveyTarget(G);
  if (!target) { G.surveying = null; return null; }
  const need = G.ship.upgrades.includes('u9') ? 1.5 : SURVEY_TIME;
  if (!G.surveying || G.surveying.siteId !== target.id) {
    G.surveying = { siteId: target.id, t: 0, need };
  }
  G.surveying.t += dt;
  if (G.surveying.t >= G.surveying.need) {
    G.surveying = null;
    completeSurvey(G, target);
    return target;
  }
  return null;
}

// A solar flare just hit: starfall debris fields appear near the ship's system.
export function starfallReveal(G) {
  const sys = systemById(G.sector, G.ship.system);
  if (!sys) return 0;
  let made = 0;
  for (const s of sys.sites) {
    if (s.surveyed || s.starfall) continue;
    if (s.type === 'cache' || s.type === 'anomaly') {
      s.starfall = true;
      s.value += 120;
      s.revealed = true;
      made++;
    }
  }
  // The flare clears asteroid fields on this system's legs: -40% fuel shortcut.
  sys.cleared = true;
  if (made > 0) addLog(G, `STARFALL: ${made} rich site${made > 1 ? 's' : ''} revealed — shortcut open (−40% fuel)`, 'good');
  return made;
}

export function nearestSite(G) {
  const sys = systemById(G.sector, G.ship.system);
  if (!sys) return null;
  let best = null, bd = Infinity;
  for (const s of sys.sites) {
    const d = Math.hypot(s.x - G.ship.x, s.y - G.ship.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
