// Ship physics: Newtonian thrust + drift, gravity wells, collisions, fuel burn.
// Fuel IS the clock: thrust burn + life-support trickle every second.
import { THRUST, BURN_THRUST, BURN_LIFE, DRAG, SHIP_RADIUS, WORLD_W, WORLD_H } from './config.js';

export function stepShip(G, input, dt) {
  const ship = G.ship;
  if (G.over || G.screen !== 'play') return;
  const thrustMul = ship.upgrades.includes('u2') ? 1.25 : 1;
  const lifeMul = ship.upgrades.includes('u7') ? 0.5 : 1;
  let ax = 0, ay = 0;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  const mag = Math.hypot(ax, ay);
  if (mag > 0 && ship.fuel > 0) {
    ax /= mag; ay /= mag;
    ship.vx += ax * THRUST * thrustMul * dt;
    ship.vy += ay * THRUST * thrustMul * dt;
    ship.angle = Math.atan2(ay, ax);
    ship.fuel = Math.max(0, ship.fuel - BURN_THRUST * dt);
    ship.thrusting = true;
  } else {
    ship.thrusting = false;
  }
  // Life-support trickle, always.
  ship.fuel = Math.max(0, ship.fuel - BURN_LIFE * lifeMul * dt);
  const sys = G.sector.systems.find((s) => s.id === ship.system);
  if (sys) {
    // Gentle gravity wells around planets.
    for (const p of sys.planets) {
      const dx = p.x - ship.x, dy = p.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d > p.radius + 4 && d < 260) {
        const pull = 9000 / (d * d);
        ship.vx += (dx / d) * pull * dt * 10;
        ship.vy += (dy / d) * pull * dt * 10;
      }
      // Collision: bounce off with hull damage.
      if (d < p.radius + SHIP_RADIUS) {
        const nx = dx / (d || 1), ny = dy / (d || 1);
        ship.x = p.x - nx * (p.radius + SHIP_RADIUS);
        ship.y = p.y - ny * (p.radius + SHIP_RADIUS);
        const vn = ship.vx * nx + ship.vy * ny;
        if (vn > 0) {
          ship.vx -= 1.6 * vn * nx;
          ship.vy -= 1.6 * vn * ny;
          damageHull(G, Math.max(1, Math.round(vn / 12)), `IMPACT ON ${p.name.toUpperCase()}`);
        }
      }
    }
    // Asteroid bumps.
    for (const a of sys.asteroids) {
      const d = Math.hypot(a.x - ship.x, a.y - ship.y);
      if (d < a.r + SHIP_RADIUS) {
        damageHull(G, 3, 'ASTEROID STRIKE');
        ship.vx += ((ship.x - a.x) / (d || 1)) * 40;
        ship.vy += ((ship.y - a.y) / (d || 1)) * 40;
      }
    }
  }
  // Drift damping (space is not quite frictionless here — playability first).
  ship.vx *= Math.max(0, 1 - DRAG * dt);
  ship.vy *= Math.max(0, 1 - DRAG * dt);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft world bounds.
  const hx = WORLD_W / 2, hy = WORLD_H / 2;
  if (ship.x < -hx) { ship.x = -hx; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > hx) { ship.x = hx; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < -hy) { ship.y = -hy; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > hy) { ship.y = hy; ship.vy = -Math.abs(ship.vy) * 0.5; }
}

// Damage only lowers hull and records the cause. The main loop owns the
// hull<=0 transition (loseShip) so physics stays a pure function.
export function damageHull(G, n, cause) {
  if (n <= 0 || G.over) return;
  G.ship.hull = Math.max(0, G.ship.hull - n);
  if (G.ship.hull <= 0 && !G.pendingLoss) {
    G.pendingLoss = { cause, fix: 'FIX: brake early, keep hull above 30 near planets' };
  }
}
