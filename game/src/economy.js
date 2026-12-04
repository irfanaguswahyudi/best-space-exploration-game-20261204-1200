// STARFALL PROSPECTOR — economy: sell, refuel, contracts, upgrades.
// All payouts are one-time per unique id; selling never softlocks a
// contract because goals read the lifetime ledger, not live cargo.
import { CFG, UPGRADES, CONTRACTS } from './config.js';
import { depotPos } from './sector.js';
import { hasUpgrade, contractDef, contractProgress, logEvent } from './state.js';
import { nearestOutpost } from './physics.js';
import { checkContracts } from './scan.js';

export function atOutpost(G) {
  const depot = nearestOutpost(G);
  if (!depot) return false;
  const pos = depotPos(depot);
  const d = Math.hypot(G.ship.x - pos.x, G.ship.y - pos.y);
  return d < 320;
}

export function sellAll(G) {
  const { ore, ice, data } = G.res;
  const gain = ore * CFG.PRICE_ORE + ice * CFG.PRICE_ICE + data * CFG.PRICE_DATA;
  if (gain <= 0) return 0;
  G.res.credits += gain;
  G.earned.credits += gain;
  G.res.ore = 0;
  G.res.ice = 0;
  G.res.data = 0;
  logEvent(G, `SOLD CARGO — ${ore} ore, ${ice} ice, ${data} data for +${gain} cr.`, 'good');
  return gain;
}

export function refuel(G) {
  const need = Math.ceil(G.ship.fuelMax - G.ship.fuel);
  if (need <= 0) return 0;
  const affordable = Math.floor(G.res.credits / CFG.FUEL_REFUEL_PRICE);
  const units = Math.min(need, affordable);
  if (units <= 0) return 0;
  const cost = units * CFG.FUEL_REFUEL_PRICE;
  G.res.credits -= cost;
  G.ship.fuel += units;
  logEvent(G, `REFUEL — +${units} fuel for ${cost} cr.`, 'info');
  return units;
}

export function buyUpgrade(G, id) {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def || hasUpgrade(G, id)) return false;
  if (G.res.credits < def.cost) return false;
  if (!atOutpost(G)) return false;
  G.res.credits -= def.cost;
  G.upgrades.push(id);
  applyUpgrade(G, def);
  logEvent(G, `UPGRADE INSTALLED — ${def.name} (${def.desc}) for ${def.cost} cr.`, 'good');
  return true;
}

function applyUpgrade(G, def) {
  switch (def.apply) {
    case 'tank':
      G.ship.fuelMax += 50;
      G.ship.fuel += 50;
      break;
    case 'cargo':
      G.ship.cargoMax += 40;
      break;
    case 'plating':
      G.ship.hullMax += 50;
      G.ship.hull += 50;
      break;
    default:
      break; // engine/scanner/shields/drill/scoop/beacon read hasUpgrade live
  }
}

// Contracts the player can take now: not done, not active, not failed,
// and not already satisfied by the lifetime ledger — taking one that is
// already complete would pay out instantly for nothing.
export function availableContracts(G) {
  return CONTRACTS.filter((c) => {
    if (G.doneContracts.includes(c.id)) return false;
    if (G.activeContracts.some((a) => a.id === c.id)) return false;
    if (G.failedContracts.includes(c.id)) return false;
    if (contractProgress(G, c) >= c.n) return false;
    return true;
  }).slice(0, 3);
}

export function acceptContract(G, id) {
  const def = contractDef(id);
  if (!def) return false;
  if (G.activeContracts.length >= 3) return false;
  if (G.doneContracts.includes(id)) return false;
  if (G.activeContracts.some((a) => a.id === id)) return false;
  G.activeContracts.push({ id, acceptedAt: G.time, deadlineAt: G.time + def.deadline });
  G.failedContracts = G.failedContracts.filter((f) => f !== id);
  logEvent(G, `CONTRACT ACCEPTED — ${def.name} (${def.goal} ${def.n}, +${def.payout} cr, ${Math.round(def.deadline / 60)} min).`, 'info');
  checkContracts(G);
  return true;
}

// Re-offer failed contracts after a minute.
export function recycleFailed(G) {
  if (G.failedContracts.length > 0 && Math.floor(G.time) % 60 === 0) {
    G.failedContracts = [];
  }
}
