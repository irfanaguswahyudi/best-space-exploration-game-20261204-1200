// STARFALL PROSPECTOR — navigation: destination selection + route readout.
// Every route shows FUEL TO ARRIVE + ETA + RESERVE before the player
// commits, so a route is a decision with a price on it.
import { CFG } from './config.js';
import { dist } from './sector.js';

// Pick the nearest point of interest of a kind, or a specific object.
export function findTarget(G, kind, id) {
  if (id) {
    const site = G.sector.sites.find((s) => s.id === id);
    if (site) return { kind: 'site', obj: site, x: site.x, y: site.y };
    const sys = G.sector.systems.find((s) => s.id === id);
    if (sys) return { kind: 'system', obj: sys, x: sys.x, y: sys.y };
  }
  return null;
}

// Fuel for one leg of distance d: ~55% of the trip under thrust +
// life support the whole way. Shared by routeTo and the return-leg readout.
export function legFuel(d) {
  const burn = (CFG.FUEL_BURN_THRUST * 0.55 + CFG.FUEL_BURN_LIFE) * (d / 190);
  return Math.ceil(burn);
}

// Route cost from the ship to a point: distance, ETA at cruise speed,
// fuel to arrive (thrust + life support over the trip), and reserve left.
export function routeTo(G, x, y) {
  const d = dist(G.ship.x, G.ship.y, x, y);
  const cruise = 190; // typical cruise speed with drag
  const eta = d / cruise;
  const fuel = legFuel(d);
  return { d: Math.round(d), eta, fuel, reserve: Math.max(0, Math.round(G.ship.fuel - fuel)) };
}

export function fmtTime(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

// Autopilot braking assist: when the player holds B near a target, kill
// velocity toward it so the ship arrives slow enough to survey.
export function brakeAssist(G, dt) {
  const t = G.target;
  if (!t) return;
  const d = dist(G.ship.x, G.ship.y, t.x, t.y);
  const speed = Math.hypot(G.ship.vx, G.ship.vy);
  if (d < 260 && speed > 40) {
    const k = Math.exp(-2.2 * dt);
    G.ship.vx *= k;
    G.ship.vy *= k;
  }
}

// Cycle the target with Tab: nearest un-surveyed revealed site, then the
// nearest system, then clear. Mouse click on a site/system also targets it.
export function cycleTarget(G) {
  const revealed = G.sector.sites.filter((s) => s.revealed && !s.done);
  revealed.sort((a, b) => dist(G.ship.x, G.ship.y, a.x, a.y) - dist(G.ship.x, G.ship.y, b.x, b.y));
  if (revealed.length > 0) {
    const cur = G.target && G.target.kind === 'site' ? G.target.obj.id : null;
    const idx = revealed.findIndex((s) => s.id === cur);
    const next = revealed[(idx + 1) % revealed.length];
    G.target = { kind: 'site', obj: next, x: next.x, y: next.y };
    return;
  }
  const uncharted = G.sector.systems.filter((s) => !s.charted);
  if (uncharted.length > 0) {
    uncharted.sort((a, b) => dist(G.ship.x, G.ship.y, a.x, a.y) - dist(G.ship.x, G.ship.y, b.x, b.y));
    const sys = uncharted[0];
    G.target = { kind: 'system', obj: sys, x: sys.x, y: sys.y };
    return;
  }
  G.target = null;
}
