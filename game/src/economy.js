// Economy: contracts, upgrades, score. One ledger, lifetime credits earned.
// Spending never punishes the score — it counts what you earned, not your bank.
import { score, buyUpgrade as buyUpgradeState, addCredits, addLog, maxHull } from './state.js';
import { UPGRADES } from './config.js';

export { score };
export const buyUpgrade = buyUpgradeState;

// A contract is claimable when its goal is met and the deadline has not passed.
export function claimableContracts(G) {
  return G.contracts.filter((c) => !c.done && !c.failed && G.time <= c.deadline);
}

// Active contract shown in the HUD: the nearest-deadline incomplete one.
export function currentContract(G) {
  const open = G.contracts.filter((c) => !c.done && !c.failed);
  open.sort((a, b) => a.deadline - b.deadline);
  return open[0] || null;
}

export function upgradeList(G) {
  return UPGRADES.map((u) => ({
    ...u, owned: G.ship.upgrades.includes(u.id),
    affordable: G.ship.credits >= u.cost,
  }));
}

// Sell gathered resources at a depot: ore 3 cr, ice 2 cr, data 5 cr per unit.
export function sellAll(G) {
  const { ore, ice, data } = G.ship;
  const gain = ore * 3 + ice * 2 + data * 5;
  if (gain <= 0) return { ok: false, why: 'Nothing to sell' };
  G.ship.ore = 0; G.ship.ice = 0; G.ship.data = 0;
  addCredits(G, gain, `Sold cargo (ore ${ore} · ice ${ice} · data ${data})`);
  return { ok: true, gain };
}

// Repair hull at a depot: 2 cr per hull point.
export function repair(G) {
  const missing = maxHull(G) - G.ship.hull;
  if (missing <= 0) return { ok: false, why: 'Hull already full' };
  const price = missing * 2;
  if (G.ship.credits < price) return { ok: false, why: `Need ${price} cr` };
  G.ship.credits -= price;
  G.ship.hull = maxHull(G);
  addLog(G, `Hull repaired +${missing} −${price} cr`, 'good');
  return { ok: true, repaired: missing, price };
}
