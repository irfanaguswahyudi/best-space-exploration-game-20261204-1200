// STARFALL PROSPECTOR — overlay screens (title / results) + depot hint.
// The in-game HUD lives in render.js; this file owns the screens that
// replace the whole frame.
import { CFG, PALETTE, UPGRADES } from './config.js';
import { scoreParts, progress } from './state.js';
import { fmtTime } from './nav.js';
import { atOutpost } from './economy.js';

const VIEW = CFG.VIEW;

export function drawTitle(G, ctx) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  // Starfield backdrop (static, seeded by time 0).
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 160; i++) {
    const x = (i * 7919) % CFG.W;
    const y = (i * 104729) % CFG.H;
    ctx.fillRect(x, y, 2, 2);
  }
  // Big planet.
  const g = ctx.createRadialGradient(1020, 240, 20, 1020, 240, 190);
  g.addColorStop(0, '#e8c890');
  g.addColorStop(0.55, '#c98f4e');
  g.addColorStop(1, '#8a5a2e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(1020, 240, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(1020, 240 + i * 42, 142, 26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Ship silhouette.
  ctx.save();
  ctx.translate(300, 560);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#e8eefc';
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(10, 12);
  ctx.lineTo(26, 26);
  ctx.lineTo(10, 18);
  ctx.lineTo(-10, 18);
  ctx.lineTo(-26, 26);
  ctx.lineTo(-10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 64px monospace';
  ctx.fillText('STARFALL', 80, 190);
  ctx.fillText('PROSPECTOR', 80, 258);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '22px monospace';
  ctx.fillText('Chart 12 systems. Survey 60 sites. Beat the flares.', 80, 310);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = 'bold 20px monospace';
  ctx.fillText('12 SYSTEMS · 24 WORLDS · 60 SITES · 18 CONTRACTS · 9 UPGRADES', 80, 350);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '18px monospace';
  ctx.fillText('WASD fly · SPACE scan · E survey · TAB target · C contract · F depot · H help', 80, 560);
  ctx.fillText('Fuel is the clock: every burn costs, and life support always burns.', 80, 590);
  ctx.fillText('Flares come with a 30 s warning — shelter, then harvest the starfall.', 80, 620);
  const blink = Math.floor(performance.now() / 500) % 2 === 0;
  if (blink) {
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 26px monospace';
    ctx.fillText('▶ PRESS ENTER OR CLICK TO LAUNCH', 80, 680);
  }
}

export function drawResults(G, ctx) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  // Starfield backdrop so the screen is not empty black.
  for (let i = 0; i < 220; i++) {
    const x = (i * 7919) % CFG.W;
    const y = (i * 104729) % CFG.H;
    ctx.fillStyle = `rgba(255,255,255,${0.2 + (i % 5) * 0.12})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const sp = scoreParts(G);
  const p = progress(G);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 52px monospace';
  ctx.fillText('GRAND SURVEY COMPLETE', CFG.W / 2, 110);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '22px monospace';
  ctx.fillText(`The whole sector is mapped — ${p.systems}/12 systems, ${p.sites}/60 sites in ${fmtTime(G.time)}.`, CFG.W / 2, 152);
  // Standout find: the expedition's own best discovery, so this ending
  // belongs to this run, not to any run.
  const standout = G.log.filter((e) => e.kind === 'good').slice(0, 1)[0];
  if (standout) {
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '20px monospace';
    ctx.fillText(`Standout find: ${standout.text}`, CFG.W / 2, 186);
  }
  ctx.font = 'bold 64px monospace';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(`${sp.total.toLocaleString('en-US')}`, CFG.W / 2, 240);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '18px monospace';
  ctx.fillText('SURVEY SCORE', CFG.W / 2, 272);
  // Ledger.
  const rows = [
    ['Systems charted', `${G.systemsCharted} × 800`, sp.systems],
    ['Sites surveyed', `${G.sitesSurveyed} × 420`, sp.sites],
    ['Contracts completed', `${G.contractsDone} × 1200`, sp.contracts],
    ['Relics found', `${G.earned.relics} × 2000`, sp.relics],
    ['Credits earned ÷ 10', `${G.earned.credits} ÷ 10`, sp.credits],
  ];
  let y = 330;
  ctx.font = '20px monospace';
  for (const [label, mult, val] of rows) {
    ctx.fillStyle = PALETTE.dim;
    ctx.textAlign = 'left';
    ctx.fillText(label, 380, y);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'right';
    ctx.fillText(`${mult}  =  ${val.toLocaleString('en-US')}`, 900, y);
    y += 38;
  }
  // Plain ledger lines (no score value) + top discoveries.
  ctx.fillStyle = PALETTE.dim;
  ctx.textAlign = 'left';
  ctx.fillText('Rescues', 380, y);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'right';
  ctx.fillText(`${G.rescues}`, 900, y);
  y += 38;
  ctx.fillStyle = PALETTE.dim;
  ctx.textAlign = 'left';
  ctx.fillText('Starfall fields harvested', 380, y);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'right';
  ctx.fillText(`${G.sector.starfallCount}`, 900, y);
  y += 56;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 20px monospace';
  ctx.fillText('TOP DISCOVERIES', CFG.W / 2, y);
  y += 34;
  ctx.font = '18px monospace';
  const top = G.log.filter((e) => e.kind === 'good').slice(0, 3);
  if (top.length === 0) {
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('No discoveries logged.', CFG.W / 2, y);
    y += 30;
  }
  for (const e of top) {
    ctx.fillStyle = PALETTE.green;
    ctx.fillText(`[${fmtTime(e.t)}] ${e.text}`, CFG.W / 2, y);
    y += 30;
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '18px monospace';
  ctx.fillText('Press R to fly again — a new sector, same ship.', CFG.W / 2, y + 20);
  ctx.textAlign = 'left';
}

// Depot hint, drawn over the world viewport when docked at an outpost.
export function drawDepotHint(G, ctx) {
  if (!atOutpost(G) || G.screen !== 'play') return;
  const x = VIEW.x + 10, y = VIEW.y + VIEW.h - 34;
  ctx.fillStyle = 'rgba(4,10,22,0.88)';
  ctx.fillRect(x, y, 700, 26);
  ctx.strokeStyle = PALETTE.accent;
  ctx.strokeRect(x + 0.5, y + 0.5, 700, 26);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'left';
  const cheapest = UPGRADES.filter((u) => !G.upgrades.includes(u.id))
    .sort((a, b) => a.cost - b.cost)[0];
  // Name the upgrade AND its effect: the transaction, not just the key.
  ctx.fillText(`AT DEPOT — F sell + refuel · C contract · U upgrade${cheapest ? `: ${cheapest.name} ${cheapest.desc} · ${cheapest.cost}cr` : ''}`, x + 8, y + 18);
}
