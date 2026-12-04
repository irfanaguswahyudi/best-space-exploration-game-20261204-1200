// STARFALL PROSPECTOR — sector generation.
// Authored route graph (SYSTEMS in config.js) + seeded decoration, so the
// sector is always feasible: a depot within reach of every leg, every
// system reachable, exactly 60 sites. Same seed => same sector.
import { CFG, SYSTEMS, OUTPOST_SYSTEMS, PLANET_KINDS, SITE_TYPES } from './config.js';
import { makeRng } from './random.js';

const PLANET_NAMES = [
  'Io', 'Rhea', 'Tethys', 'Mimas', 'Dione', 'Enceladus', 'Titan', 'Europa',
  'Ganymede', 'Callisto', 'Phobos', 'Deimos', 'Charon', 'Triton', 'Nereid',
  'Proteus', 'Larissa', 'Despina', 'Galatea', 'Thalassa', 'Naiad', 'Opal',
  'Beryl', 'Quartz',
];

const SITE_PREFIX = [
  'Kappa', 'Sigma', 'Vega', 'Lyra', 'Draco', 'Corvus', 'Aquila', 'Cygnus',
  'Orion', 'Perseus', 'Andromeda', 'Cassiopeia', 'Hydra', 'Leo', 'Scorpius',
];

export function buildSector(seed) {
  const rng = makeRng(seed);
  const systems = SYSTEMS.map((s, i) => {
    const planets = [];
    // The depot pad sits at (+150,-120) from the star (~192u out). A planet
    // on that bearing would sit on the pad and graze every parked ship, so
    // re-roll angles that land within 180u of the pad.
    const depotAng = Math.atan2(-120, 150);
    for (let p = 0; p < CFG.PLANETS_PER_SYSTEM; p++) {
      const kind = PLANET_KINDS[(i * 2 + p * 3) % PLANET_KINDS.length];
      let ang = rng.range(0, Math.PI * 2);
      const dist = 190 + p * 130 + rng.range(-20, 20);
      if (OUTPOST_SYSTEMS.includes(i)) {
        let guard = 0;
        while (guard++ < 8) {
          const px = s.x + Math.cos(ang) * dist;
          const py = s.y + Math.sin(ang) * dist;
          if (Math.hypot(px - (s.x + 150), py - (s.y - 120)) >= 180) break;
          ang = depotAng + Math.PI + rng.range(-0.9, 0.9);
        }
      }
      planets.push({
        id: `p${i}_${p}`,
        name: PLANET_NAMES[(i * 2 + p) % PLANET_NAMES.length],
        kind: kind.kind,
        r: kind.r,
        c1: kind.c1, c2: kind.c2, c3: kind.c3,
        x: s.x + Math.cos(ang) * dist,
        y: s.y + Math.sin(ang) * dist,
        system: i,
      });
    }
    return {
      id: i, name: s.name, x: s.x, y: s.y, hue: s.hue, kind: s.kind,
      radius: 430, charted: false, planets,
      outpost: OUTPOST_SYSTEMS.includes(i),
    };
  });

  // Exactly 60 sites, 5 per system, placed near (but not on) planets.
  const sites = [];
  let n = 0;
  for (let i = 0; i < CFG.SYSTEMS; i++) {
    for (let k = 0; k < CFG.SITES_PER_SYSTEM; k++) {
      const t = SITE_TYPES[(i + k * 2 + (k === 4 ? 1 : 0)) % SITE_TYPES.length];
      // One relic per system at most: force slot 4 to relic only in 3 systems.
      const type = (k === 4 && (i === 2 || i === 5 || i === 8))
        ? SITE_TYPES[5]
        : (k === 4 ? SITE_TYPES[(i + 1) % 5] : t);
      const ang = rng.range(0, Math.PI * 2);
      const dist = rng.range(120, 380);
      const px = systems[i].x + Math.cos(ang) * dist;
      const py = systems[i].y + Math.sin(ang) * dist;
      sites.push({
        id: `s${n}`,
        name: `${SITE_PREFIX[n % SITE_PREFIX.length]}-${100 + n}`,
        type: type.type, res: type.res, amount: type.amount,
        credits: type.credits,
        x: Math.max(60, Math.min(CFG.WORLD_W - 60, px)),
        y: Math.max(60, Math.min(CFG.WORLD_H - 60, py)),
        system: i, done: false, revealed: i === 0, // home system starts revealed
        starfall: false,
      });
      n++;
    }
  }

  // Asteroid fields: seeded clusters that drift slowly. One field sits
  // between HELIX and KESTREL as the early shortcut risk.
  const asteroids = [];
  const fields = [
    { x: 780, y: 380, n: 14, r: 260 },
    { x: 2300, y: 1100, n: 18, r: 320 },
    { x: 1500, y: 1400, n: 12, r: 240 },
    { x: 3100, y: 1100, n: 16, r: 300 },
    { x: 900, y: 2100, n: 12, r: 240 },
  ];
  for (const f of fields) {
    for (let i = 0; i < f.n; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(0, f.r);
      asteroids.push({
        x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d,
        r: rng.range(7, 16), vx: rng.range(-6, 6), vy: rng.range(-6, 6),
        rot: rng.range(0, Math.PI * 2), vr: rng.range(-0.4, 0.4),
        field: true,
      });
    }
  }

  // Background stars: fixed per seed, drawn in parallax layers.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rng.range(0, CFG.WORLD_W), y: rng.range(0, CFG.WORLD_H),
      s: rng.range(0.6, 2.2), layer: rng.int(0, 2), tw: rng.range(0, Math.PI * 2),
    });
  }

  return { seed, systems, sites, asteroids, stars, starfallCount: 0 };
}

// Distance helpers (shared by several systems).
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// An outpost depot sits at a fixed offset from its system's star — every
// distance check (docking, respawn, drawing) uses this one position.
export function depotPos(sys) {
  return { x: sys.x + 150, y: sys.y - 120 };
}
