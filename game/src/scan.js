// STARFALL PROSPECTOR — scan + survey + discovery.
// A scan ANSWERS: it reveals sites in range with their type and value.
// A survey PAYS once: each site has a unique id and one payout, ever.
import { CFG } from './config.js';
import { dist } from './sector.js';
import { hasUpgrade, logEvent, contractProgress, contractDef, scoreParts } from './state.js';

// Fire a scan pulse. Costs fuel (free with FUEL SCOOP), reveals sites.
export function fireScan(G) {
  if (G.scanCooldown > 0 || G.screen !== 'play') return false;
  const cost = hasUpgrade(G, 'scoop') ? 0 : CFG.FUEL_SCAN_COST;
  if (G.ship.fuel < cost) return false;
  G.ship.fuel -= cost;
  G.scanCooldown = CFG.SCAN_COOLDOWN;
  const range = CFG.SCAN_RANGE + (hasUpgrade(G, 'scanner') ? 350 : 0);
  G.fx.scan = { x: G.ship.x, y: G.ship.y, r: 0, max: range, t: 0 };
  let found = 0;
  for (const site of G.sector.sites) {
    if (!site.revealed && dist(G.ship.x, G.ship.y, site.x, site.y) <= range) {
      site.revealed = true;
      found++;
    }
  }
  // Scanning a system's star from inside its radius charts the system.
  for (const sys of G.sector.systems) {
    if (!sys.charted && dist(G.ship.x, G.ship.y, sys.x, sys.y) <= sys.radius) {
      sys.charted = true;
      G.systemsCharted++;
      logEvent(G, `SYSTEM CHARTED — ${sys.name} (${sys.kind}). ${G.systemsCharted}/12 systems.`, 'good');
    }
  }
  if (found > 0) logEvent(G, `SCAN — ${found} new site${found > 1 ? 's' : ''} revealed in range.`, 'info');
  return true;
}

// Survey progress: hold near a revealed site. Returns progress 0..1.
export function surveyStep(G, dt) {
  const fx = G.fx.survey;
  if (!fx) return 0;
  const site = G.sector.sites.find((s) => s.id === fx.siteId);
  if (!site || site.done) {
    G.fx.survey = null;
    return 0;
  }
  const d = dist(G.ship.x, G.ship.y, site.x, site.y);
  if (d > CFG.SURVEY_RANGE + 30) {
    G.fx.survey = null; // drifted away: survey cancels
    return 0;
  }
  const rate = hasUpgrade(G, 'drill') ? 2 : 1;
  fx.p += (dt / CFG.SURVEY_TIME) * rate;
  if (fx.p >= 1) {
    completeSurvey(G, site);
    G.fx.survey = null;
    return 1;
  }
  return fx.p;
}

export function startSurvey(G) {
  if (G.fx.survey) return;
  const near = nearestSurveyable(G);
  if (near) G.fx.survey = { siteId: near.id, p: 0 };
}

function nearestSurveyable(G) {
  let best = null;
  let bestD = Infinity;
  for (const site of G.sector.sites) {
    if (!site.revealed || site.done) continue;
    const d = dist(G.ship.x, G.ship.y, site.x, site.y);
    if (d <= CFG.SURVEY_RANGE && d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

function completeSurvey(G, site) {
  const scoreBefore = scoreParts(G).total;
  const contractsBefore = G.contractsDone;
  site.done = true;
  G.sitesSurveyed++;
  const bonus = hasUpgrade(G, 'beacon') ? 1.25 : 1;
  const credits = Math.round(site.credits * bonus);
  const amount = site.amount;
  G.res.credits += credits;
  G.earned.credits += credits;
  if (site.res === 'relic') {
    G.res.relics += 1;
    G.earned.relics += 1;
  } else {
    G.res[site.res] += amount;
    G.earned[site.res] += amount;
  }
  const consequence = starfallConsequence(G, site);
  const yieldText = site.res === 'relic'
    ? `RELIC +${credits} cr`
    : `+${amount} ${site.res.toUpperCase()} +${credits} cr`;
  logEvent(G, `DISCOVERED — ${site.name} (${site.type}) · ${yieldText}. ${G.sitesSurveyed}/60 sites.${consequence ? ' ' + consequence : ''}`, 'good');
  const doneBeforeList = [...G.doneContracts];
  checkContracts(G);
  checkWin(G);
  // Score feedback on the find itself. If a contract completed on this
  // survey, combine the two into one banner: the site identity and reward
  // must survive the contract announcement, not be replaced by it.
  const delta = scoreParts(G).total - scoreBefore;
  const newly = G.doneContracts.filter((id) => !doneBeforeList.includes(id));
  if (newly.length > 0) {
    const def = contractDef(newly[0]);
    G.fx.banner = {
      text: `${site.name} — ${site.type.toUpperCase()} SURVEYED`,
      sub: `${yieldText} · ${def.name} COMPLETE +${def.payout} cr · score +${delta.toLocaleString('en-US')}`,
      t: 0,
    };
  } else if (G.contractsDone === contractsBefore) {
    G.fx.banner = { text: `${site.name} — ${site.type.toUpperCase()} SURVEYED`, sub: `${yieldText} · score +${delta.toLocaleString('en-US')}`, t: 0 };
  }
}

function starfallConsequence(G, site) {
  // Discoveries change the next move: surveying a starfall site opens a
  // shortcut (fuel saved to the next system) and is logged as such.
  if (site.starfall) {
    return 'STARFALL SHORTCUT: debris cleared — next leg costs ~40% less fuel.';
  }
  return '';
}

// Contracts: check every active contract against the ledger on each event.
export function checkContracts(G) {
  for (const ac of [...G.activeContracts]) {
    const def = contractDef(ac.id);
    if (!def) continue;
    if (contractProgress(G, def) >= def.n) {
      G.activeContracts = G.activeContracts.filter((a) => a.id !== ac.id);
      G.doneContracts.push(ac.id);
      G.contractsDone++;
      G.res.credits += def.payout;
      G.earned.credits += def.payout;
      logEvent(G, `CONTRACT COMPLETE — ${def.name}: +${def.payout} cr. (${G.contractsDone} done)`, 'good');
      G.fx.banner = { text: `CONTRACT COMPLETE — ${def.name}`, sub: `+${def.payout} credits`, t: 0 };
      checkWin(G);
    }
  }
}

export function checkWin(G) {
  if (!G.complete && G.systemsCharted >= CFG.SYSTEMS && G.sitesSurveyed >= CFG.SITES_TOTAL) {
    G.complete = true;
    G.screen = 'results';
    logEvent(G, 'GRAND SURVEY COMPLETE — the whole sector is mapped.', 'good');
  }
}

// Fail contracts whose deadline passed (they can be re-accepted).
export function checkDeadlines(G) {
  for (const ac of [...G.activeContracts]) {
    if (G.time > ac.deadlineAt) {
      G.activeContracts = G.activeContracts.filter((a) => a.id !== ac.id);
      G.failedContracts.push(ac.id);
      const def = contractDef(ac.id);
      logEvent(G, `CONTRACT FAILED — ${def ? def.name : ac.id}: deadline passed. It can be taken again.`, 'bad');
    }
  }
}
