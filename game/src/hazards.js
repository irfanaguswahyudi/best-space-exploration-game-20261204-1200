// STARFALL PROSPECTOR — hazards: the solar flare cycle + starfall.
// A flare is a decision, not a surprise: 30 s of warning, shelter is any
// planet or outpost within 280u, and the flare's aftermath is the game's
// signature — starfall fields that open shortcuts and rich sites.
import { CFG } from './config.js';
import { dist, depotPos } from './sector.js';
import { hasUpgrade, logEvent } from './state.js';
import { damageHull } from './physics.js';

export function stepFlare(G, dt) {
  const f = G.flare;
  if (f.active) {
    // The flare is hitting right now (3 s of burn).
    f.active -= dt;
    if (f.active <= 0) {
      f.active = 0;
      f.nextIn = CFG.FLARE_PERIOD;
      spawnStarfall(G);
    }
    return;
  }
  if (f.warnIn > 0) {
    f.warnIn -= dt;
    if (f.warnIn <= 0) {
      f.warnIn = 0;
      flareHits(G);
    }
    return;
  }
  f.nextIn -= dt;
  if (f.nextIn <= CFG.FLARE_WARN) {
    f.warnIn = CFG.FLARE_WARN;
    f.nextIn = 0;
    logEvent(G, `SOLAR FLARE INCOMING — ${CFG.FLARE_WARN}s. Shelter near a planet or outpost!`, 'bad');
    G.fx.banner = { text: 'SOLAR FLARE INCOMING', sub: 'Shelter near a planet or outpost — 30 s', t: 0 };
  }
}

function sheltered(G) {
  for (const sys of G.sector.systems) {
    if (dist(G.ship.x, G.ship.y, sys.x, sys.y) < CFG.SHELTER_RADIUS) return sys;
    // A depot IS shelter: an outpost's pad counts, not just its star.
    if (sys.outpost) {
      const dp = depotPos(sys);
      if (dist(G.ship.x, G.ship.y, dp.x, dp.y) < CFG.SHELTER_RADIUS) return sys;
    }
    for (const p of sys.planets) {
      if (dist(G.ship.x, G.ship.y, p.x, p.y) < CFG.SHELTER_RADIUS) return p;
    }
  }
  return null;
}

export function shelterEta(G) {
  let best = Infinity;
  for (const sys of G.sector.systems) {
    best = Math.min(best, dist(G.ship.x, G.ship.y, sys.x, sys.y) - CFG.SHELTER_RADIUS);
    if (sys.outpost) {
      const dp = depotPos(sys);
      best = Math.min(best, dist(G.ship.x, G.ship.y, dp.x, dp.y) - CFG.SHELTER_RADIUS);
    }
    for (const p of sys.planets) {
      best = Math.min(best, dist(G.ship.x, G.ship.y, p.x, p.y) - CFG.SHELTER_RADIUS);
    }
  }
  if (best <= 0) return 0;
  return best / 190; // seconds at cruise speed
}

function flareHits(G) {
  G.flare.count++;
  const shelter = sheltered(G);
  G.flare.active = 3;
  if (shelter) {
    logEvent(G, `FLARE HIT — sheltered behind ${shelter.name || 'the outpost'}. No damage.`, 'good');
    G.fx.banner = { text: 'FLARE WEATHERED', sub: 'Sheltered — no damage', t: 0 };
  } else {
    const dmg = Math.round(CFG.DMG_FLARE_OPEN * (hasUpgrade(G, 'shields') ? 0.5 : 1));
    logEvent(G, `FLARE HIT — caught in open space! HULL -${dmg}.`, 'bad');
    G.fx.banner = { text: 'FLARE HIT — CAUGHT IN OPEN SPACE', sub: `Hull -${dmg}`, t: 0 };
    damageHull(G, dmg, 'FLARE — caught in open space');
  }
  G.fx.shake = Math.max(G.fx.shake, 0.5);
}

// After every flare: 2–3 starfall sites appear near the ship's region,
// rich and one-time — and one asteroid field clears, opening a shortcut.
function spawnStarfall(G) {
  const rng = Math.random; // gameplay variety only; spawned sites are fixed once placed
  const count = 2 + Math.floor(rng() * 2);
  let spawned = 0;
  for (let i = 0; i < count; i++) {
    const sys = G.sector.systems[Math.floor(rng() * G.sector.systems.length)];
    const a = rng() * Math.PI * 2;
    const d = 150 + rng() * 220;
    const type = i === 0 ? 'relic cache' : (rng() < 0.5 ? 'anomaly' : 'ore vein');
    const res = type === 'relic cache' ? 'relic' : type === 'anomaly' ? 'data' : 'ore';
    const amount = res === 'relic' ? 1 : res === 'data' ? 14 : 18;
    const credits = res === 'relic' ? 250 : res === 'data' ? 110 : 60;
    G.sector.sites.push({
      id: `sf${G.sector.starfallCount}_${i}`,
      name: `STARFALL-${G.sector.starfallCount}${String.fromCharCode(65 + i)}`,
      type, res, amount, credits,
      x: Math.max(60, Math.min(CFG.WORLD_W - 60, sys.x + Math.cos(a) * d)),
      y: Math.max(60, Math.min(CFG.WORLD_H - 60, sys.y + Math.sin(a) * d)),
      system: sys.id, done: false, revealed: true, starfall: true,
    });
    spawned++;
  }
  G.sector.starfallCount++;
  // Clear the nearest asteroid field: the shortcut the flare opened.
  G.sector.asteroids = G.sector.asteroids.filter((a) => {
    const d = dist(a.x, a.y, G.ship.x, G.ship.y);
    return d > 700;
  });
  logEvent(G, `STARFALL — the flare scattered ${spawned} rich debris field${spawned > 1 ? 's' : ''} and cleared a lane. New sites on the map!`, 'good');
  G.fx.banner = { text: `STARFALL — ${spawned} RICH FIELDS REVEALED`, sub: 'Debris cleared a shortcut lane', t: 0 };
}
