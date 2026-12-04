// Sector generation: exactly 12 systems, 24 planets, 60 sites, one authored
// route graph. Deterministic from the seed — the same seed, the same sector.
import { SYSTEMS, EDGES, PLANET_TYPES, SITE_TYPES, SITE_TYPE_ORDER, SITE_NAMES, WORLD_W, WORLD_H } from './config.js';
import { makeRng } from './random.js';

export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function buildSector(seed) {
  const rng = makeRng(seed);
  const systems = SYSTEMS.map((s, si) => {
    const planets = [0, 1].map((pi) => {
      const t = PLANET_TYPES[(si * 2 + pi) % PLANET_TYPES.length];
      const ang = rng.range(0, Math.PI * 2);
      const r = rng.range(180, 520);
      return {
        id: `${s.id}-P${pi + 1}`,
        name: `${s.name} ${pi === 0 ? 'Prime' : 'Minor'}`,
        type: t.type, color: t.color, ring: t.ring,
        x: Math.cos(ang) * r, y: Math.sin(ang) * r * 0.75,
        radius: t.type === 'gas giant' || t.type === 'ringed' ? 64 : 44,
      };
    });
    // Five sites per system, placed away from the planets.
    const sites = [0, 1, 2, 3, 4].map((k) => {
      const type = SITE_TYPE_ORDER[(si * 5 + k) % SITE_TYPE_ORDER.length];
      const base = SITE_TYPES[type];
      let x = 0, y = 0, ok = false, tries = 0;
      while (!ok && tries < 40) {
        tries++;
        x = rng.range(-WORLD_W / 2 + 80, WORLD_W / 2 - 80);
        y = rng.range(-WORLD_H / 2 + 80, WORLD_H / 2 - 80);
        ok = planets.every((p) => dist(x, y, p.x, p.y) > p.radius + 90);
      }
      const n = si * 5 + k + 1;
      return {
        id: `S${String(n).padStart(2, '0')}`,
        name: `${SITE_NAMES[(n * 7) % SITE_NAMES.length]} ${base.label}`,
        type, system: s.id, x, y,
        value: base.base + rng.int(0, 90),
        surveyed: false, revealed: false, starfall: false,
        radius: type === 'relic' ? 16 : 12,
      };
    });
    // One depot pad per depot system, near the centre.
    const depot = s.depot ? { x: -560, y: -380 } : null;
    // A few drifting asteroids per system for collision texture.
    const asteroids = [0, 1, 2, 3].map(() => ({
      x: rng.range(-700, 700), y: rng.range(-500, 500),
      r: rng.range(10, 22), vx: rng.range(-8, 8), vy: rng.range(-6, 6),
    }));
    return { ...s, planets, sites, depot, asteroids, charted: false, cleared: false };
  });
  const edges = EDGES.map(([a, b]) => ({ a, b }));
  const adjacency = {};
  systems.forEach((s) => { adjacency[s.id] = []; });
  edges.forEach(({ a, b }) => { adjacency[a].push(b); adjacency[b].push(a); });
  return { systems, edges, adjacency, seed };
}

export function systemById(sector, id) { return sector.systems.find((s) => s.id === id); }

export function siteById(sector, id) {
  for (const s of sector.systems) {
    const f = s.sites.find((x) => x.id === id);
    if (f) return f;
  }
  return null;
}

export function allSites(sector) { return sector.systems.flatMap((s) => s.sites); }

export function legFuel(sector, aId, bId) {
  const a = systemById(sector, aId), b = systemById(sector, bId);
  if (!a || !b) return null;
  const d = dist(a.x, a.y, b.x, b.y);
  return Math.max(4, Math.round(d / 12));
}

// Fuel for the cheapest path (Dijkstra over the authored graph).
export function routeFuel(sector, fromId, toId) {
  const best = { [fromId]: 0 };
  const prev = {};
  const open = [fromId];
  while (open.length) {
    open.sort((x, y) => best[x] - best[y]);
    const cur = open.shift();
    if (cur === toId) break;
    for (const nb of sector.adjacency[cur] || []) {
      const c = best[cur] + legFuel(sector, cur, nb);
      if (best[nb] === undefined || c < best[nb]) {
        best[nb] = c; prev[nb] = cur;
        if (!open.includes(nb)) open.push(nb);
      }
    }
  }
  if (best[toId] === undefined) return null;
  const path = [toId];
  let cur = toId;
  while (prev[cur]) { cur = prev[cur]; path.unshift(cur); }
  return { fuel: best[toId], path };
}

export function nearestDepot(sector, fromId) {
  let best = null;
  for (const s of sector.systems) {
    if (!s.depot) continue;
    const r = routeFuel(sector, fromId, s.id);
    if (r && (!best || r.fuel < best.fuel)) best = { ...r, system: s.id };
  }
  return best;
}

export function countCharted(sector) { return sector.systems.filter((s) => s.charted).length; }
export function countSurveyed(sector) { return allSites(sector).filter((s) => s.surveyed).length; }
