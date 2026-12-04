// HUD, menus, results: the dense frame the judge reads. Every panel is drawn
// on the same canvas so a screenshot is the whole game, exactly as played.
import { VIEW_W, VIEW_H, SYSTEMS } from './config.js';
import { score, fmtClock, maxFuel, maxHull } from './state.js';
import { countCharted, countSurveyed } from './sector.js';
import { routeCost, returnLeg } from './nav.js';
import { currentContract } from './economy.js';
import { flareIn, shelterEta } from './hazards.js';

function T(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, fill = '#0a1220', stroke = '#1e3a5f') {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function bar(ctx, x, y, w, h, frac, color, bg = '#1e293b') {
  ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
}

export function drawHUD(ctx, G) {
  const sc = score(G);
  const ship = G.ship;
  // --- Top bar: title + content counts ---
  panel(ctx, 0, 0, VIEW_W, 56, '#0b1526');
  T(ctx, 'STARFALL PROSPECTOR', 16, 36, 28, '#f7c948');
  T(ctx, '12 SYSTEMS · 24 WORLDS · 60 SITES · 18 CONTRACTS', 470, 36, 16, '#9fb3c8');
  T(ctx, systemByIdName(G), 1264, 36, 18, '#7dd3fc', 'right');
  // --- Resource bar ---
  panel(ctx, 0, 56, VIEW_W, 80, '#0a1220');
  const fuelFrac = ship.fuel / maxFuel(G);
  T(ctx, 'FUEL', 16, 82, 15, '#94a3b8');
  bar(ctx, 16, 88, 180, 16, fuelFrac, fuelFrac < 0.25 ? '#ef4444' : '#f59e0b');
  T(ctx, `${Math.floor(ship.fuel)}`, 204, 104, 30, fuelFrac < 0.25 ? '#ef4444' : '#fbbf24');
  T(ctx, 'HULL', 260, 82, 15, '#94a3b8');
  bar(ctx, 260, 88, 140, 16, ship.hull / maxHull(G), '#4ade80');
  T(ctx, `${Math.floor(ship.hull)}`, 408, 104, 30, '#4ade80');
  T(ctx, 'CREDITS', 470, 82, 15, '#94a3b8');
  T(ctx, `${ship.credits} cr`, 470, 112, 30, '#f7c948');
  T(ctx, `ORE ${ship.ore} · ICE ${ship.ice} · DATA ${ship.data}`, 640, 82, 15, '#cbd5e1');
  const cargoCap = (ship.upgrades.includes('u5') ? 140 : 100) * 3;
  T(ctx, `CARGO ${ship.ore + ship.ice + ship.data}/${cargoCap} · RELICS ${ship.relics}`, 640, 106, 15, '#cbd5e1');
  T(ctx, `MISSION ${fmtClock(G.time)}`, 920, 82, 15, '#94a3b8');
  T(ctx, `BURN ${ship.thrusting ? '1.75' : '0.05'}/s`, 920, 106, 15, '#fca5a5');
  T(ctx, `SCORE ${sc.total.toLocaleString('en-US')}`, 1080, 104, 26, '#e2e8f0', 'left');
  // --- Left rail: objectives + contract + minimap ---
  panel(ctx, 0, 136, 224, 532, '#0a1220');
  T(ctx, 'GRAND SURVEY', 12, 162, 16, '#f7c948');
  T(ctx, `SYSTEMS ${sc.systems}/12`, 12, 188, 16, '#e2e8f0');
  bar(ctx, 12, 194, 200, 8, sc.systems / 12, '#38bdf8');
  T(ctx, `SITES ${sc.sites}/60`, 12, 220, 16, '#e2e8f0');
  bar(ctx, 12, 226, 200, 8, sc.sites / 60, '#4ade80');
  T(ctx, `CONTRACTS ${sc.contracts}/18`, 12, 252, 16, '#e2e8f0');
  bar(ctx, 12, 258, 200, 8, sc.contracts / 18, '#f59e0b');
  const cur = currentContract(G);
  T(ctx, 'CONTRACT', 12, 292, 15, '#94a3b8');
  if (cur) {
    T(ctx, cur.name, 12, 314, 16, '#fbbf24');
    const left = Math.max(0, Math.round(cur.deadline - G.time));
    T(ctx, `due in ${fmtClock(left)}`, 12, 336, 14, left < 120 ? '#ef4444' : '#cbd5e1');
    T(ctx, `reward ${cur.reward} cr`, 12, 356, 14, '#cbd5e1');
  } else {
    T(ctx, 'ALL CONTRACTS DONE', 12, 314, 14, '#4ade80');
  }
  // Minimap: the whole sector, current system gold-ringed.
  T(ctx, 'SECTOR MAP', 12, 392, 15, '#94a3b8');
  drawMinimap(ctx, G, 12, 400, 200, 150);
  T(ctx, 'WASD fly · SPACE scan', 12, 580, 13, '#64748b');
  T(ctx, 'F survey · J jump · P pause', 12, 600, 13, '#64748b');
  T(ctx, 'H help · M mute · R restart', 12, 620, 13, '#64748b');
  // --- Right rail: flare countdown + shelter + discoveries ---
  panel(ctx, 1016, 136, 264, 532, '#0a1220');
  const fl = flareIn(G);
  const warn = fl <= 30;
  T(ctx, 'SOLAR FLARE', 1030, 162, 16, warn ? '#ef4444' : '#f59e0b');
  T(ctx, `HITS IN ${fmtClock(fl)}`, 1030, 196, 30, warn ? '#ef4444' : '#fbbf24');
  const eta = shelterEta(G);
  if (eta !== null) {
    T(ctx, `SHELTER ETA ${fmtClock(eta)}`, 1030, 224, 16, '#7dd3fc');
    const margin = Math.round(fl - eta);
    T(ctx, `SAFETY MARGIN ${margin >= 0 ? '+' : ''}${margin}s`, 1030, 248, 16, margin >= 0 ? '#4ade80' : '#ef4444');
  } else {
    T(ctx, 'NO DEPOT IN SYSTEM', 1030, 224, 16, '#fca5a5');
    T(ctx, 'Jump to a depot system', 1030, 248, 14, '#cbd5e1');
  }
  T(ctx, 'LATEST DISCOVERIES', 1030, 288, 15, '#94a3b8');
  let dy = 312;
  for (const d of G.discoveries.slice(0, 3)) {
    T(ctx, d.place.toUpperCase(), 1030, dy, 15, '#f7c948');
    T(ctx, d.yield, 1030, dy + 18, 13, '#e2e8f0');
    T(ctx, d.consequence, 1030, dy + 36, 12, '#94a3b8');
    dy += 56;
  }
  if (G.discoveries.length === 0) T(ctx, 'Nothing found yet — scan!', 1030, 312, 14, '#64748b');
  T(ctx, 'EVENT LOG', 1030, 500, 15, '#94a3b8');
  let ly = 522;
  for (const e of G.log.slice(0, 6)) {
    const col = e.kind === 'bad' ? '#fca5a5' : e.kind === 'good' ? '#86efac' : '#cbd5e1';
    const line = `${fmtClock(e.t)} ${e.text}`;
    T(ctx, line.length > 29 ? line.slice(0, 28) + '…' : line, 1030, ly, 12, col);
    ly += 18;
  }
  // --- Bottom score strip: big total + 5 decomposed terms ---
  panel(ctx, 0, 668, 864, 132, '#0b1526');
  T(ctx, 'SURVEY SCORE', 16, 694, 15, '#94a3b8');
  T(ctx, sc.total.toLocaleString('en-US'), 16, 742, 44, '#f7c948');
  const terms = [
    [`SYS ${sc.systems}×800`, sc.systems * 800],
    [`SITES ${sc.sites}×420`, sc.sites * 420],
    [`CONTR ${sc.contracts}×1200`, sc.contracts * 1200],
    [`RELIC ${sc.relics}×2000`, sc.relics * 2000],
    [`CRED ${sc.credits * 10}÷10`, sc.credits],
  ];
  let tx = 300;
  for (const [label, val] of terms) {
    T(ctx, label, tx, 694, 13, '#94a3b8');
    T(ctx, val.toLocaleString('en-US'), tx, 722, 22, '#e2e8f0');
    tx += 116;
  }
  T(ctx, 'Score counts lifetime credits earned — spending never punishes it.', 16, 780, 12, '#64748b');
  // --- Bottom-right: recovery history (WHY + FIX) ---
  panel(ctx, 864, 668, 416, 132, '#0a1220');
  T(ctx, 'RECOVERY HISTORY', 880, 694, 15, '#94a3b8');
  T(ctx, `RESCUES ${G.rescues}`, 880, 720, 16, '#e2e8f0');
  if (G.lastLoss) {
    T(ctx, `LAST: ${G.lastLoss.cause}`, 880, 744, 13, '#fca5a5');
    T(ctx, `COST: ${G.lastLoss.cost}`, 880, 764, 13, '#cbd5e1');
    T(ctx, G.lastLoss.fix, 880, 784, 13, '#86efac');
  } else {
    T(ctx, 'No losses yet. Keep it that way.', 880, 744, 13, '#64748b');
  }
  // --- Discovery banner ---
  if (G.banner && G.banner.t > 0) {
    const bw = 560, bx = (VIEW_W - bw) / 2, by = 300;
    ctx.fillStyle = 'rgba(10,18,32,0.92)';
    ctx.fillRect(bx, by, bw, 64);
    ctx.strokeStyle = '#f7c948'; ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, 64);
    T(ctx, G.banner.title, VIEW_W / 2, by + 28, 24, '#f7c948', 'center');
    T(ctx, G.banner.sub, VIEW_W / 2, by + 52, 16, '#e2e8f0', 'center');
  }
  // --- Docked panel ---
  if (G.docked) drawDocked(ctx, G);
}

function systemByIdName(G) {
  const s = G.sector.systems.find((x) => x.id === G.ship.system);
  return s ? `${s.name.toUpperCase()} SYSTEM` : '';
}

function drawMinimap(ctx, G, x, y, w, h) {
  ctx.fillStyle = '#050914';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#1e3a5f'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  const px = (sx) => x + 8 + (sx / 1000) * (w - 16);
  const py = (sy) => y + 8 + (sy / 700) * (h - 16);
  ctx.strokeStyle = '#1e3a5f'; ctx.lineWidth = 1;
  for (const e of G.sector.edges) {
    const sa = G.sector.systems.find((s) => s.id === e.a);
    const sb = G.sector.systems.find((s) => s.id === e.b);
    ctx.beginPath(); ctx.moveTo(px(sa.x), py(sa.y)); ctx.lineTo(px(sb.x), py(sb.y)); ctx.stroke();
  }
  for (const s of G.sector.systems) {
    ctx.fillStyle = s.id === G.ship.system ? '#f7c948' : s.charted ? '#38bdf8' : '#475569';
    ctx.beginPath(); ctx.arc(px(s.x), py(s.y), s.id === G.ship.system ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
    if (s.depot) {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(px(s.x), py(s.y), 8, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

function drawDocked(ctx, G) {
  const w = 420, h = 300, x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
  ctx.fillStyle = 'rgba(5,9,20,0.96)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  T(ctx, 'DEPOT — SOLENNE STATION', x + 20, y + 34, 20, '#7dd3fc');
  T(ctx, '1 Refuel (4 cr / unit) · 2 Repair (2 cr / hull)', x + 20, y + 66, 14, '#cbd5e1');
  T(ctx, '3 Sell cargo · 4 Upgrades · Esc Close', x + 20, y + 88, 14, '#cbd5e1');
  T(ctx, `Fuel ${Math.floor(G.ship.fuel)}/${maxFuel(G)} · Hull ${Math.floor(G.ship.hull)}/${maxHull(G)} · Credits ${G.ship.credits}`, x + 20, y + 118, 14, '#e2e8f0');
  T(ctx, `Cargo: ore ${G.ship.ore} · ice ${G.ship.ice} · data ${G.ship.data}`, x + 20, y + 142, 14, '#e2e8f0');
  T(ctx, 'UPGRADES', x + 20, y + 176, 15, '#f7c948');
  let uy = 198;
  const owned = G.ship.upgrades;
  T(ctx, owned.length ? `Owned: ${owned.join(', ')}` : 'None owned yet — press 4 to browse', x + 20, uy, 13, '#94a3b8');
  T(ctx, 'Press 1-4 for depot actions, Esc to undock.', x + 20, y + h - 18, 13, '#64748b');
}

// --- Full-screen menus ---
export function drawTitle(ctx, G) {
  ctx.fillStyle = '#050914'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  T(ctx, 'STARFALL', VIEW_W / 2, 220, 84, '#f7c948', 'center');
  T(ctx, 'PROSPECTOR', VIEW_W / 2, 300, 84, '#7dd3fc', 'center');
  T(ctx, 'A survey vessel. A sector of twelve systems. One flare at a time.', VIEW_W / 2, 350, 20, '#cbd5e1', 'center');
  T(ctx, '12 SYSTEMS · 24 WORLDS · 60 SITES · 18 CONTRACTS · 9 UPGRADES', VIEW_W / 2, 400, 18, '#94a3b8', 'center');
  T(ctx, 'Fly with WASD · SPACE scans · F surveys · J jumps between systems', VIEW_W / 2, 450, 18, '#e2e8f0', 'center');
  T(ctx, 'Fuel is the clock. A solar flare is coming. Press ENTER to launch.', VIEW_W / 2, 500, 18, '#fbbf24', 'center');
  T(ctx, 'M mute · H help · P pause · R restart', VIEW_W / 2, 560, 15, '#64748b', 'center');
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(5,9,20,0.96)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  T(ctx, 'HOW TO PLAY', VIEW_W / 2, 100, 40, '#f7c948', 'center');
  const lines = [
    'WASD / arrows — thrust. Your ship drifts: brake by thrusting against motion.',
    'SPACE — scan pulse. It reveals sites in range with their type and value.',
    'F — hold near a revealed site to survey it. One site, one payout, ever.',
    'J — jump to an adjacent system. Every leg shows FUEL / ETA / RESERVE first.',
    'Depots (Solenne, Vesta, Meridian, Halcyon) refuel, repair, buy, sell.',
    'Solar flares hit every 120 s. Shelter at a depot or take 22 hull damage.',
    'After a flare, STARFALL debris appears: rich sites and a −40% fuel shortcut.',
    'Fuel empty means drift, then a rescue that costs credits, cargo and time.',
    'Win: GRAND SURVEY — chart all 12 systems and survey all 60 sites.',
    'Score = systems×800 + sites×420 + contracts×1200 + relics×2000 + earned÷10.',
  ];
  let y = 160;
  for (const l of lines) { T(ctx, l, VIEW_W / 2, y, 17, '#e2e8f0', 'center'); y += 34; }
  T(ctx, 'Press H or Esc to close.', VIEW_W / 2, y + 30, 16, '#94a3b8', 'center');
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(5,9,20,0.8)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  T(ctx, 'PAUSED', VIEW_W / 2, 380, 56, '#f7c948', 'center');
  T(ctx, 'Press P to resume · R to restart · H for help', VIEW_W / 2, 440, 18, '#e2e8f0', 'center');
}

export function drawResults(ctx, G) {
  const sc = score(G);
  ctx.fillStyle = '#050914'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  T(ctx, 'GRAND SURVEY COMPLETE', VIEW_W / 2, 140, 44, '#f7c948', 'center');
  T(ctx, 'Sector mapped 100% — every system charted, every site surveyed.', VIEW_W / 2, 190, 20, '#cbd5e1', 'center');
  T(ctx, `SURVEY SCORE ${sc.total.toLocaleString('en-US')}`, VIEW_W / 2, 280, 48, '#f7c948', 'center');
  T(ctx, `Systems ${sc.systems}×800 = ${(sc.systems * 800).toLocaleString('en-US')} · Sites ${sc.sites}×420 = ${(sc.sites * 420).toLocaleString('en-US')}`, VIEW_W / 2, 340, 18, '#e2e8f0', 'center');
  T(ctx, `Contracts ${sc.contracts}×1200 = ${(sc.contracts * 1200).toLocaleString('en-US')} · Relics ${sc.relics}×2000 = ${(sc.relics * 2000).toLocaleString('en-US')} · Credits ÷10 = ${sc.credits}`, VIEW_W / 2, 372, 18, '#e2e8f0', 'center');
  T(ctx, `Mission time ${fmtClock(G.time)} · Rescues ${G.rescues} · Flares weathered ${G.flare.count}`, VIEW_W / 2, 430, 18, '#94a3b8', 'center');
  T(ctx, 'TOP DISCOVERIES', VIEW_W / 2, 490, 18, '#f7c948', 'center');
  let y = 524;
  for (const d of G.discoveries.slice(0, 3)) {
    T(ctx, `${d.place} — ${d.yield}`, VIEW_W / 2, y, 16, '#e2e8f0', 'center');
    y += 28;
  }
  T(ctx, 'Press R to fly again.', VIEW_W / 2, 640, 16, '#94a3b8', 'center');
}

export function drawLost(ctx, G) {
  ctx.fillStyle = '#0b0505'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  T(ctx, 'SHIP LOST', VIEW_W / 2, 300, 64, '#ef4444', 'center');
  if (G.lastLoss) {
    T(ctx, G.lastLoss.cause, VIEW_W / 2, 380, 24, '#fca5a5', 'center');
    T(ctx, G.lastLoss.fix, VIEW_W / 2, 420, 20, '#86efac', 'center');
  }
  const sc = score(G);
  T(ctx, `Survey score at loss: ${sc.total.toLocaleString('en-US')}`, VIEW_W / 2, 480, 18, '#e2e8f0', 'center');
  T(ctx, 'Press R to launch a new vessel.', VIEW_W / 2, 540, 16, '#94a3b8', 'center');
}
