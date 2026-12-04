// Navigation: route costs, fuel/ETA/reserve for a destination, inter-system jumps.
// A route is a decision because fuel is the clock: every leg shows its price.
import { legFuel, routeFuel, systemById, nearestDepot } from './sector.js';
import { chartSystem, addLog, addCredits, maxFuel } from './state.js';

export { legFuel, routeFuel };

// Cost to fly to a system: {fuel, etaSeconds, reserve} or null if unreachable.
export function routeCost(G, targetId) {
  const r = routeFuel(G.sector, G.ship.system, targetId);
  if (!r) return null;
  const eta = Math.round(r.fuel * 2.4); // ~2.4 s of burn per fuel unit, incl. coasting
  const reserve = Math.max(0, Math.round(G.ship.fuel - r.fuel));
  return { fuel: r.fuel, eta, reserve, path: r.path };
}

// Cheapest return leg from a system back to any depot.
export function returnLeg(G, fromId) {
  return nearestDepot(G.sector, fromId); // {fuel, path, system} or null
}

// Adjacent systems with their route costs, for the nav panel (J).
export function adjacentSystems(G) {
  const adj = G.sector.adjacency[G.ship.system] || [];
  return adj.map((id) => {
    const sys = systemById(G.sector, id);
    return { id, name: sys.name, cost: routeCost(G, id) };
  });
}

// Jump to an adjacent system: pay the leg, advance the clock, chart on arrival.
export function jump(G, targetId) {
  const adj = G.sector.adjacency[G.ship.system] || [];
  if (!adj.includes(targetId)) return { ok: false, why: 'No direct route' };
  const fuel = legFuel(G.sector, G.ship.system, targetId);
  if (G.ship.fuel < fuel) return { ok: false, why: `Need ${fuel} fuel, have ${Math.floor(G.ship.fuel)}` };
  G.ship.fuel -= fuel;
  G.ship.system = targetId;
  G.ship.x = 0; G.ship.y = 0; G.ship.vx = 0; G.ship.vy = 0;
  G.time += 12; // transit time
  G.stats.jumps++;
  G.docked = false;
  chartSystem(G, targetId);
  const sys = systemById(G.sector, targetId);
  addLog(G, `Jumped to ${sys.name} (−${fuel} fuel)`);
  return { ok: true, fuel };
}

// Dock at a depot: refuel (paid) and repair.
export function dock(G) {
  const sys = systemById(G.sector, G.ship.system);
  if (!sys || !sys.depot) return { ok: false, why: 'No depot in this system' };
  const d = Math.hypot(G.ship.x - sys.depot.x, G.ship.y - sys.depot.y);
  if (d > 90) return { ok: false, why: 'Fly to the depot pad' };
  G.docked = true;
  return { ok: true };
}

export function refuel(G, amount = maxFuel(G) - G.ship.fuel) {
  const room = maxFuel(G) - G.ship.fuel;
  const buy = Math.min(amount, room);
  const price = buy * 4;
  if (buy <= 0) return { ok: false, why: 'Tank full' };
  if (G.ship.credits < price) return { ok: false, why: `Need ${price} cr` };
  G.ship.credits -= price;
  G.ship.fuel += buy;
  addLog(G, `Refuelled +${Math.round(buy)} fuel −${price} cr`, 'good');
  return { ok: true, bought: buy, price };
}
