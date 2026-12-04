// Hazards: solar flare countdown, shelter-or-risk calls, asteroid drift.
// A flare caught in the open hurts; a flare survived opens starfall riches.
import { FLARE_PERIOD, FLARE_WARN, FLARE_DAMAGE } from './config.js';
import { systemById } from './sector.js';
import { addLog, rescue, loseShip } from './state.js';
import { damageHull } from './physics.js';
import { starfallReveal } from './scan.js';

// Advance the flare clock by dt. Returns 'warn' | 'hit' | null.
export function stepFlare(G, dt) {
  const f = G.flare;
  if (G.over || G.screen !== 'play') return null;
  const prev = f.nextAt;
  f.nextAt -= dt;
  if (prev > FLARE_WARN && f.nextAt <= FLARE_WARN && f.nextAt > 0) {
    addLog(G, `SOLAR FLARE IN ${Math.ceil(f.nextAt)}s — seek shelter at a depot`, 'warn');
    G.banner = { title: 'SOLAR FLARE INCOMING', sub: 'Shelter at a depot or take the hit', t: 3 };
    return 'warn';
  }
  if (f.nextAt <= 0) {
    f.count++;
    f.nextAt = FLARE_PERIOD;
    f.warnAt = FLARE_PERIOD - FLARE_WARN;
    const sys = systemById(G.sector, G.ship.system);
    const sheltered = !!(sys && sys.depot && Math.hypot(G.ship.x - sys.depot.x, G.ship.y - sys.depot.y) < 140);
    f.sheltered = sheltered;
    if (sheltered) {
      addLog(G, 'Flare weathered in shelter — no damage', 'good');
    } else {
      damageHull(G, FLARE_DAMAGE, 'CAUGHT IN THE OPEN BY A SOLAR FLARE');
      addLog(G, `Solar flare hit! −${FLARE_DAMAGE} hull`, 'bad');
      G.banner = { title: 'FLARE HIT −22 HULL', sub: 'Shelter at a depot next time', t: 3 };
    }
    starfallReveal(G);
    return 'hit';
  }
  return null;
}

// Seconds until the next flare. Negative while the warning is live.
export function flareIn(G) { return Math.max(0, G.flare.nextAt); }

// Seconds for the ship to reach the nearest depot pad at cruise speed.
export function shelterEta(G) {
  const sys = systemById(G.sector, G.ship.system);
  if (!sys || !sys.depot) return null;
  const d = Math.hypot(G.ship.x - sys.depot.x, G.ship.y - sys.depot.y);
  return Math.max(1, Math.round(d / 90));
}

// Drift asteroids slowly so the field feels alive.
export function stepAsteroids(G, dt) {
  const sys = systemById(G.sector, G.ship.system);
  if (!sys) return;
  for (const a of sys.asteroids) {
    a.x += a.vx * dt; a.y += a.vy * dt;
    if (a.x < -780) a.x = 780;
    if (a.x > 780) a.x = -780;
    if (a.y < -580) a.y = 580;
    if (a.y > 580) a.y = -580;
  }
}

// Called by the main loop after each step: resolve pending loss / rescue.
export function resolveOutcomes(G) {
  if (G.pendingLoss && !G.over) {
    const { cause, fix } = G.pendingLoss;
    G.pendingLoss = null;
    loseShip(G, cause, fix);
    return 'lost';
  }
  if (!G.over && G.ship.fuel <= 0 && Math.hypot(G.ship.vx, G.ship.vy) < 4 && !G.rescuePending) {
    G.rescuePending = true;
    rescue(G);
    G.rescuePending = false;
    return 'rescued';
  }
  return null;
}
