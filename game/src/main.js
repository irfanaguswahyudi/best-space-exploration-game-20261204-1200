// Boot + main loop: fixed-step 60 Hz, one screen at a time, no surprises.
import { createGame, serializeSave, applySave, fmtClock, score, checkWin, checkContracts } from './state.js';
import { stepShip } from './physics.js';
import { stepSurvey, scanPulse } from './scan.js';
import { stepFlare, stepAsteroids, resolveOutcomes } from './hazards.js';
import { drawWorld } from './render.js';
import { drawHUD, drawTitle, drawHelp, drawPause, drawResults, drawLost } from './ui.js';
import { attachInput, readInput, consume, isHeld, endFrame } from './input.js';
import { setThrust, setMuted, isMuted, playScan, playDiscovery, playAlarm, playDock, playJump } from './audio.js';
import { jump, dock, refuel, adjacentSystems } from './nav.js';
import { sellAll, repair, upgradeList, buyUpgrade } from './economy.js';
import { stageShot } from './shots.js';

const SAVE_KEY = 'starfall-prospector-save-v1';

let G = createGame();
let canvas, ctx;
let navOpen = false;
let helpOpen = false;
let lastSave = 0;

function boot() {
  canvas = document.getElementById('game');
  ctx = canvas.getContext('2d');
  attachInput(canvas);
  // Test hook for play-test.mjs (read-only state, no gameplay effect).
  window.__starfall = {
    screen: () => G.screen,
    fuel: () => G.ship.fuel,
    hull: () => G.ship.hull,
    score: () => score(G).total,
    scanPulse: () => G.scan.pulse,
    navOpen: () => navOpen,
    helpOpen: () => helpOpen,
    docked: () => G.docked,
    muted: () => isMuted(),
  };
  // Restore a save if one exists.
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) applySave(G, JSON.parse(raw));
  } catch { /* corrupted save: start fresh */ }
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    G = stageShot(G, shot) || G;
    render();
    window.__shotReady = true;
    return;
  }
  let last = performance.now();
  let acc = 0;
  const step = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= 1 / 60) { tick(1 / 60); acc -= 1 / 60; }
    render();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  window.addEventListener('beforeunload', saveGame);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
}

function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(serializeSave(G))); } catch { /* storage full/blocked */ }
}

function tick(dt) {
  // Global keys.
  if (consume('KeyM')) setMuted(!isMuted());
  if (consume('KeyR') && G.screen !== 'title') { G = createGame(); navOpen = false; return; }
  if (consume('KeyH')) { helpOpen = !helpOpen; return; }
  if (helpOpen) { if (consume('Escape')) helpOpen = false; endFrame(); return; }
  if (G.screen === 'title') {
    if (consume('Enter') || consume('Space')) G.screen = 'play';
    endFrame(); return;
  }
  if (consume('KeyP')) {
    if (G.screen === 'play') G.screen = 'pause';
    else if (G.screen === 'pause') G.screen = 'play';
    endFrame(); return;
  }
  if (G.screen === 'pause') { endFrame(); return; }
  if (G.screen === 'results' || G.screen === 'lost') { endFrame(); return; }
  if (G.over) { endFrame(); return; }

  // Play screen.
  G.time += dt;
  if (G.banner) G.banner.t -= dt;
  const input = readInput();
  const thrusting = input.up || input.down || input.left || input.right;
  G.ship.thrusting = thrusting;
  setThrust(thrusting);
  stepShip(G, input, dt);
  stepFlare(G, dt);
  stepAsteroids(G, dt);
  if (G.scan.pulse > 0) G.scan.pulse = Math.max(0, G.scan.pulse - dt * 1.4);
  // Survey while F is held near a site.
  if (isHeld('KeyF')) {
    const done = stepSurvey(G, dt);
    if (done) playDiscovery();
  } else if (G.surveying) G.surveying = null;
  if (consume('Space')) { scanPulse(G); playScan(); }
  if (consume('KeyJ')) navOpen = !navOpen;
  if (consume('KeyE')) {
    const r = dock(G);
    if (r.ok) { G.docked = true; playDock(); }
    else if (r.why) { /* out of range: nothing */ }
  }
  if (consume('Escape')) { G.docked = false; navOpen = false; }
  // Depot keys (only while docked).
  if (G.docked) {
    if (consume('Digit1')) { const r = refuel(G); if (r.ok) playDock(); }
    if (consume('Digit2')) { const r = repair(G); if (r.ok) playDock(); }
    if (consume('Digit3')) { const r = sellAll(G); if (r.ok) playDiscovery(); }
    if (consume('Digit4')) {
      const next = upgradeList(G).find((u) => !u.owned && u.affordable);
      if (next) { buyUpgrade(G, next.id); playDiscovery(); }
    }
  }
  // Nav jump keys (only while the nav panel is open).
  if (navOpen) {
    const adj = adjacentSystems(G);
    for (let i = 0; i < adj.length; i++) {
      if (consume(`Digit${i + 1}`)) {
        const r = jump(G, adj[i].id);
        if (r.ok) { navOpen = false; playJump(); }
      }
    }
  }
  // Flare alarm on the warning threshold.
  if (G.flare.nextAt <= 30 && !G.flare.warned) { G.flare.warned = true; playAlarm(); }
  if (G.flare.nextAt > 30) G.flare.warned = false;
  resolveOutcomes(G);
  checkContracts(G);
  checkWin(G);
  if (G.time - lastSave > 10) { saveGame(); lastSave = G.time; }
  endFrame();
}

function render() {
  ctx.clearRect(0, 0, 1280, 800);
  if (G.screen === 'title') { drawTitle(ctx, G); }
  else if (G.screen === 'results') { drawResults(ctx, G); }
  else if (G.screen === 'lost') { drawLost(ctx, G); }
  else {
    drawWorld(ctx, G);
    drawHUD(ctx, G);
    if (G.screen === 'pause') drawPause(ctx);
    if (navOpen) drawNavPanel(ctx, G);
  }
  if (helpOpen) drawHelp(ctx);
}

// Nav panel: adjacent systems with FUEL / ETA / RESERVE before you commit.
function drawNavPanel(ctx, G) {
  const adj = adjacentSystems(G);
  const w = 520, h = 90 + adj.length * 30, x = (1280 - w) / 2, y = 200;
  ctx.fillStyle = 'rgba(5,9,20,0.96)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#f7c948'; ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.font = 'bold 18px monospace'; ctx.fillStyle = '#f7c948'; ctx.textAlign = 'left';
  ctx.fillText('JUMP — pick a system (1-9)', x + 16, y + 32);
  adj.forEach((s, i) => {
    const c = s.cost;
    const txt = `${i + 1}. ${s.name.toUpperCase()}  FUEL ${c.fuel} · ETA ${fmtClock(c.eta)} · RESERVE ${c.reserve} (back ${c.returnFuel})`;
    ctx.font = 'bold 15px monospace';
    ctx.fillStyle = c.reserve < 0 ? '#ef4444' : '#e2e8f0';
    ctx.fillText(txt, x + 16, y + 62 + i * 30);
  });
  ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#94a3b8';
  ctx.fillText('Esc to close · a red reserve means you cannot return.', x + 16, y + h - 14);
}

document.addEventListener('DOMContentLoaded', boot);
