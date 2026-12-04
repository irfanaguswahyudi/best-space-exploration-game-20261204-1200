// STARFALL PROSPECTOR — ship flight: Newtonian thrust + drift.
// Fuel is the clock: full thrust burns 1.7/s and life support 0.05/s even
// when coasting, so a route is always a decision, never free.
import { CFG } from './config.js';
import { clamp, dist, depotPos } from './sector.js';
import { hasUpgrade, logEvent } from './state.js';

export function stepShip(G, input, dt) {
  const s = G.ship;
  const thrustMul = hasUpgrade(G, 'engine') ? 1.25 : 1;
  // Steering.
  if (input.left) s.angle -= CFG.SHIP_TURN * dt;
  if (input.right) s.angle += CFG.SHIP_TURN * dt;
  // Thrust.
  let thrusting = false;
  if (input.thrust && s.fuel > 0) {
    const a = CFG.SHIP_THRUST * thrustMul;
    s.vx += Math.cos(s.angle) * a * dt;
    s.vy += Math.sin(s.angle) * a * dt;
    s.fuel = Math.max(0, s.fuel - CFG.FUEL_BURN_THRUST * dt);
    thrusting = true;
  }
  // Reverse / brake: half thrust backwards, costs half fuel.
  if (input.brake && s.fuel > 0) {
    const a = CFG.SHIP_THRUST * 0.6 * thrustMul;
    s.vx -= Math.cos(s.angle) * a * dt;
    s.vy -= Math.sin(s.angle) * a * dt;
    s.fuel = Math.max(0, s.fuel - CFG.FUEL_BURN_THRUST * 0.5 * dt);
    thrusting = true;
  }
  // Life support always burns.
  s.fuel = Math.max(0, s.fuel - CFG.FUEL_BURN_LIFE * dt);
  // Drag: soft speed cap, keeps drift readable.
  const drag = Math.exp(-CFG.SHIP_DRAG * dt);
  s.vx *= drag;
  s.vy *= drag;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed > CFG.SHIP_MAX_SPEED) {
    s.vx = (s.vx / speed) * CFG.SHIP_MAX_SPEED;
    s.vy = (s.vy / speed) * CFG.SHIP_MAX_SPEED;
  }
  s.x = clamp(s.x + s.vx * dt, 20, CFG.WORLD_W - 20);
  s.y = clamp(s.y + s.vy * dt, 20, CFG.WORLD_H - 20);
  // Wall bounce: soft, keeps the ship inside the sector.
  if (s.x <= 20 || s.x >= CFG.WORLD_W - 20) s.vx *= -0.4;
  if (s.y <= 20 || s.y >= CFG.WORLD_H - 20) s.vy *= -0.4;
  G.fx.thrust = thrusting ? 1 : Math.max(0, G.fx.thrust - dt * 4);

  // Gravity wells: planets pull gently inside 3x their radius.
  for (const sys of G.sector.systems) {
    for (const p of sys.planets) {
      const d = dist(s.x, s.y, p.x, p.y);
      if (d < p.r * 3 && d > p.r + 6) {
        const pull = 26 * (1 - d / (p.r * 3));
        s.vx += ((p.x - s.x) / d) * pull * dt;
        s.vy += ((p.y - s.y) / d) * pull * dt;
      }
      // Hard collision with a planet: bounce + damage.
      if (d < p.r + CFG.SHIP_RADIUS) {
        const nx = (s.x - p.x) / d, ny = (s.y - p.y) / d;
        s.x = p.x + nx * (p.r + CFG.SHIP_RADIUS);
        s.y = p.y + ny * (p.r + CFG.SHIP_RADIUS);
        const vn = s.vx * nx + s.vy * ny;
        if (vn < 0) {
          s.vx -= 1.6 * vn * nx;
          s.vy -= 1.6 * vn * ny;
          damageHull(G, 6, `IMPACT — grazed ${p.name}`);
        }
      }
    }
  }
  return thrusting;
}

// Asteroid drift + collisions.
export function stepAsteroids(G, dt) {
  const s = G.ship;
  const shield = hasUpgrade(G, 'shields') ? 0.5 : 1;
  for (const a of G.sector.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    if (a.x < 0) a.x += CFG.WORLD_W;
    if (a.x > CFG.WORLD_W) a.x -= CFG.WORLD_W;
    if (a.y < 0) a.y += CFG.WORLD_H;
    if (a.y > CFG.WORLD_H) a.y -= CFG.WORLD_H;
    const d = dist(s.x, s.y, a.x, a.y);
    if (d < a.r + CFG.SHIP_RADIUS) {
      const nx = (s.x - a.x) / (d || 1), ny = (s.y - a.y) / (d || 1);
      s.x = a.x + nx * (a.r + CFG.SHIP_RADIUS);
      s.y = a.y + ny * (a.r + CFG.SHIP_RADIUS);
      s.vx = nx * 60 + a.vx;
      s.vy = ny * 60 + a.vy;
      damageHull(G, Math.round(CFG.DMG_ASTEROID * shield), 'IMPACT — asteroid strike');
      G.fx.shake = Math.max(G.fx.shake, 0.35);
    }
  }
}

export function damageHull(G, amount, cause) {
  if (amount <= 0 || G.screen !== 'play') return;
  G.ship.hull = Math.max(0, G.ship.hull - amount);
  G.fx.shake = Math.max(G.fx.shake, 0.3);
  logEvent(G, `${cause} — HULL -${amount} (${Math.round(G.ship.hull)}/${G.ship.hullMax})`, 'bad');
  if (G.ship.hull <= 0) loseShip(G, cause);
}

// Hull 0: the ship is lost. Rescue is never free: credits + half cargo +
// 90 s of mission time, respawn at the nearest outpost at 50 fuel.
export function loseShip(G, cause) {
  const cost = Math.min(G.res.credits, CFG.RESCUE_CREDITS);
  const lostOre = Math.floor(G.res.ore / 2);
  const lostIce = Math.floor(G.res.ice / 2);
  const lostData = Math.floor(G.res.data / 2);
  G.res.credits -= cost;
  G.res.ore -= lostOre;
  G.res.ice -= lostIce;
  G.res.data -= lostData;
  G.time += 90;
  G.rescues++;
  const fix = cause.includes('asteroid')
    ? 'FIX: slow down in asteroid fields — brake early, steer around the grey clusters.'
    : cause.includes('flare') || cause.includes('FLARE')
      ? 'FIX: shelter within 280u of a planet or outpost before the flare hits.'
      : 'FIX: keep fuel above 20 — rescue costs credits and half your cargo.';
  G.lastLoss = { cause, cost, fix, at: Math.round(G.time) };
  G.losses.push(G.lastLoss);
  logEvent(G, `SHIP LOST — ${cause}. Rescue cost ${cost} cr + half cargo. ${fix}`, 'bad');
  // Respawn at the nearest outpost's depot pad.
  const depot = nearestOutpost(G);
  const pos = depotPos(depot);
  G.ship.x = pos.x + 80;
  G.ship.y = pos.y + 80;
  G.ship.vx = 0;
  G.ship.vy = 0;
  G.ship.fuel = CFG.FUEL_RESCUE;
  G.ship.hull = CFG.HULL_RESCUE;
  G.cam.x = G.ship.x;
  G.cam.y = G.ship.y;
}

// Fuel 0 and drifting to a stop: same rescue, different cause.
export function checkStranded(G) {
  const s = G.ship;
  const speed = Math.hypot(s.vx, s.vy);
  if (s.fuel <= 0 && speed < 4 && G.screen === 'play') {
    loseShip(G, 'FUEL RAN OUT IN THE VOID');
    return true;
  }
  return false;
}

export function nearestOutpost(G) {
  let best = null;
  let bestD = Infinity;
  for (const sys of G.sector.systems) {
    if (!sys.outpost) continue;
    const d = dist(G.ship.x, G.ship.y, sys.x, sys.y);
    if (d < bestD) {
      bestD = d;
      best = sys;
    }
  }
  return best;
}
