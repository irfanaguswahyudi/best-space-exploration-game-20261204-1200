// Canvas world renderer: starfield, planets, sites, ship, particles, routes.
// The world viewport is the centre panel (224,136,792,532) of the 1280x800 frame.
import { VIEW_W, VIEW_H } from './config.js';
import { systemById } from './sector.js';
import { makeRng } from './random.js';

export const WORLD_VIEW = { x: 224, y: 136, w: 792, h: 532 };

export function worldToView(wx, wy) {
  const s = Math.min(WORLD_VIEW.w / 1600, WORLD_VIEW.h / 1200);
  return {
    x: WORLD_VIEW.x + WORLD_VIEW.w / 2 + wx * s,
    y: WORLD_VIEW.y + WORLD_VIEW.h / 2 + wy * s,
    s,
  };
}

export function drawWorld(ctx, G) {
  const v = WORLD_VIEW;
  const sys = systemById(G.sector, G.ship.system);
  // Panel background: deep space with a nebula wash in the system palette.
  ctx.save();
  ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); ctx.clip();
  ctx.fillStyle = '#050914';
  ctx.fillRect(v.x, v.y, v.w, v.h);
  const rng = makeRng(G.seed + 7);
  for (let i = 0; i < 90; i++) {
    const x = v.x + rng.next() * v.w, y = v.y + rng.next() * v.h;
    const b = rng.next();
    ctx.fillStyle = b > 0.9 ? '#ffffff' : b > 0.7 ? '#cfe8ff' : '#5a6b8a';
    ctx.globalAlpha = 0.35 + b * 0.65;
    ctx.fillRect(x, y, b > 0.9 ? 2 : 1, b > 0.9 ? 2 : 1);
  }
  ctx.globalAlpha = 1;
  if (sys) {
    // Nebula blobs.
    for (let i = 0; i < 3; i++) {
      const nx = v.x + ((i * 317 + 80) % v.w), ny = v.y + ((i * 211 + 60) % v.h);
      const g = ctx.createRadialGradient(nx, ny, 10, nx, ny, 190);
      g.addColorStop(0, sys.palette[i % 3] + '33');
      g.addColorStop(1, sys.palette[i % 3] + '00');
      ctx.fillStyle = g;
      ctx.fillRect(nx - 190, ny - 190, 380, 380);
    }
    // Route lines to adjacent systems (from the ship, in world space they are
    // drawn as faint guides to the system edge with fuel labels).
    // Planets.
    for (const p of sys.planets) {
      const pt = worldToView(p.x, p.y);
      drawPlanet(ctx, pt.x, pt.y, p.radius * pt.s, p);
    }
    // Depot pad.
    if (sys.depot) {
      const d = worldToView(sys.depot.x, sys.depot.y);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
      ctx.strokeRect(d.x - 26, d.y - 18, 52, 36);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText('DEPOT', d.x, d.y - 24);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(d.x - 20, d.y - 2, 40, 4);
    }
    // Asteroids.
    ctx.fillStyle = '#8a8378';
    for (const a of sys.asteroids) {
      const pt = worldToView(a.x, a.y);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(3, a.r * pt.s), 0, Math.PI * 2); ctx.fill();
    }
    // Sites.
    for (const s of sys.sites) {
      const pt = worldToView(s.x, s.y);
      drawSite(ctx, pt.x, pt.y, s, G);
    }
    // Scan pulse ring.
    if (G.scan.pulse > 0) {
      const sh = worldToView(G.ship.x, G.ship.y);
      const range = 260 * (G.ship.upgrades.includes('u3') ? 1.6 : 1) * sh.s;
      ctx.strokeStyle = `rgba(56,189,248,${0.7 * G.scan.pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sh.x, sh.y, range * (1 - G.scan.pulse * 0.5), 0, Math.PI * 2); ctx.stroke();
    }
    // Route overlay: two labelled options from the ship (cover + nav).
    if (G.routeOverlay) drawRoutes(ctx, G);
    if (G.showSectorMap) drawSectorMap(ctx, G);
    // Ship + thrust + drift trail.
    drawShip(ctx, G);
  }
  ctx.restore();
  // Viewport frame.
  ctx.strokeStyle = '#1e3a5f'; ctx.lineWidth = 2;
  ctx.strokeRect(v.x, v.y, v.w, v.h);
}

function drawRoutes(ctx, G) {
  const sh = worldToView(G.ship.x, G.ship.y);
  const r = G.routeOverlay;
  const line = (t, color) => {
    const p = worldToView(t.x, t.y);
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash([8, 5]);
    ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.setLineDash([]);
    // Label on a dark chip so the dashed line never strikes through the text.
    // Kept out of the banner band (y 285–375) so the banner never covers it.
    ctx.font = 'bold 13px monospace';
    const w = ctx.measureText(t.label).width + 12;
    let lx = Math.min(p.x + 8, WORLD_VIEW.x + WORLD_VIEW.w - w - 4);
    let ly = p.y - 10;
    if (ly > 285 && ly < 375) ly = ly < 330 ? 278 : 382;
    ctx.fillStyle = 'rgba(5,9,20,0.88)';
    ctx.fillRect(lx - 4, ly - 14, w, 20);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(t.label, lx, ly);
  };
  line(r.direct, '#38bdf8');
  line(r.richer, '#facc15');
}

// Full sector map inside the world viewport (route shot).
function drawSectorMap(ctx, G) {
  const v = WORLD_VIEW;
  ctx.fillStyle = '#050914';
  ctx.fillRect(v.x, v.y, v.w, v.h);
  const px = (sx) => v.x + 60 + (sx / 1000) * (v.w - 120);
  const py = (sy) => v.y + 50 + (sy / 700) * (v.h - 100);
  ctx.strokeStyle = '#1e3a5f'; ctx.lineWidth = 1;
  for (const e of G.sector.edges) {
    const sa = G.sector.systems.find((s) => s.id === e.a);
    const sb = G.sector.systems.find((s) => s.id === e.b);
    ctx.beginPath(); ctx.moveTo(px(sa.x), py(sa.y)); ctx.lineTo(px(sb.x), py(sb.y)); ctx.stroke();
  }
  for (const route of G.sectorRoutes || []) {
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
    ctx.beginPath();
    route.path.forEach((id, i) => {
      const s = G.sector.systems.find((x) => x.id === id);
      if (i === 0) ctx.moveTo(px(s.x), py(s.y)); else ctx.lineTo(px(s.x), py(s.y));
    });
    ctx.stroke();
  }
  for (const s of G.sector.systems) {
    ctx.fillStyle = s.id === G.ship.system ? '#f7c948' : s.charted ? '#38bdf8' : '#475569';
    ctx.beginPath(); ctx.arc(px(s.x), py(s.y), s.id === G.ship.system ? 8 : 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
    ctx.fillText(s.name.toUpperCase() + (s.depot ? ' ⬢' : ''), px(s.x), py(s.y) - 12);
  }
  let ry = v.y + v.h - 44;
  for (const route of G.sectorRoutes || []) {
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px monospace'; ctx.textAlign = 'left';
    ctx.fillText(route.label, v.x + 16, ry);
    ry += 20;
  }
}

function drawPlanet(ctx, x, y, r, p) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, p.color);
  g.addColorStop(1, '#0b0f1a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  // Surface bands / craters.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.arc(x, y + i * r * 0.45, r * 0.85, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
  if (p.ring) {
    ctx.strokeStyle = 'rgba(232,201,122,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.7, r * 0.45, -0.3, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#e8f4f8';
  ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
  ctx.fillText(p.name.toUpperCase(), x, y + r + 16);
}

function drawSite(ctx, x, y, s, G) {
  const colors = { anomaly: '#c084fc', wreck: '#f59e0b', outpost: '#38bdf8', 'ice field': '#7dd3fc', relic: '#facc15', cache: '#a3e635', 'asteroid field': '#a8a29e', comet: '#e0f2fe', station: '#f472b6', beacon: '#fda4af' };
  const c = colors[s.type] || '#ffffff';
  if (!s.revealed) {
    // Unrevealed: faint question mark — the scan answers.
    ctx.fillStyle = 'rgba(148,163,184,0.55)';
    ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
    ctx.fillText('?', x, y + 5);
    return;
  }
  if (s.starfall) {
    // Gold halo + sparkle identity for starfall sites.
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillText('✦', x, y - 22);
  }
  ctx.fillStyle = c;
  ctx.beginPath();
  if (s.type === 'relic') {
    ctx.moveTo(x, y - 9); ctx.lineTo(x + 8, y + 6); ctx.lineTo(x - 8, y + 6); ctx.closePath(); ctx.fill();
  } else {
    ctx.arc(x, y, s.surveyed ? 5 : 8, 0, Math.PI * 2); ctx.fill();
  }
  if (s.surveyed) {
    ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 11px monospace'; ctx.textAlign = 'left';
    ctx.fillText('✓', x + 10, y + 4);
  }
  ctx.fillStyle = s.surveyed ? '#86efac' : '#e8f4f8';
  ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
  ctx.fillText(s.name.toUpperCase(), x, y - 14);
  if (s.type === 'relic' && !s.surveyed) {
    ctx.fillStyle = '#facc15';
    ctx.fillText(`RELIC · ${s.value}cr`, x, y + 24);
  }
}

function drawShip(ctx, G) {
  const sh = worldToView(G.ship.x, G.ship.y);
  const a = G.ship.angle;
  ctx.save();
  ctx.translate(sh.x, sh.y);
  ctx.rotate(a + Math.PI / 2);
  // Drift trail.
  if (G.ship.thrusting) {
    ctx.fillStyle = '#fb923c';
    const flick = 3 + Math.sin(G.time * 13) * 2; // deterministic flicker
    ctx.beginPath();
    ctx.moveTo(-5, 12); ctx.lineTo(0, 24 + flick); ctx.lineTo(5, 12);
    ctx.closePath(); ctx.fill();
  }
  // Recognisable survey-vessel silhouette: dart hull + survey dish.
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(0, -16); ctx.lineTo(10, 10); ctx.lineTo(4, 6); ctx.lineTo(0, 10); ctx.lineTo(-4, 6); ctx.lineTo(-10, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(0, -2, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Survey progress ring.
  if (G.surveying) {
    const p = G.surveying.t / G.surveying.need;
    ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sh.x, sh.y, 24, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
    ctx.fillText('SURVEYING…', sh.x, sh.y + 38); // below the ship: never over the site label
  }
}
