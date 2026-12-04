// STARFALL PROSPECTOR — headless browser play-test over CDP.
// Drives the real game in Playwright Chromium: launch, fly, scan, survey,
// depot trade, contract, upgrade, flare shelter, pause/help. Fails on any
// console error or failed request. Uses Node 24's built-in WebSocket — no
// extra dependency. Run: node play-test.mjs [port]  (server on that port)
import { execFile, spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = Number(process.argv[2] || 8080);
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const URL = `http://localhost:${PORT}/game/index.html?seed=7`;

let failures = [];
let consoleErrors = [];
let failedRequests = [];
function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) failures.push(name);
}

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox',
  '--remote-debugging-port=9222', '--window-size=1280,800',
  '--force-device-scale-factor=1', 'about:blank',
], { stdio: 'ignore' });

async function getTarget() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch('http://localhost:9222/json/list');
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('CDP target never appeared');
}

function connectWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.onopen = () => resolve(ws);
    ws.onerror = (e) => reject(e);
  });
}

let id = 0;
const pending = new Map();
function send(ws, method, params = {}) {
  return new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}

async function evalJs(ws, expr) {
  const r = await send(ws, 'Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 500));
  return r.result?.value;
}

async function sendKey(ws, type, code, key) {
  await send(ws, 'Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0 });
}
async function tap(ws, code, key, holdMs = 80) {
  await sendKey(ws, 'keyDown', code, key);
  await sleep(holdMs);
  await sendKey(ws, 'keyUp', code, key);
}

try {
  const target = await getTarget();
  const ws = await connectWs(target.webSocketDebuggerUrl);
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve } = pending.get(msg.id);
      pending.delete(msg.id);
      resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(JSON.stringify(msg.params.exceptionDetails).slice(0, 300));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(JSON.stringify(msg.params.args).slice(0, 300));
    }
    if (msg.method === 'Network.loadingFailed') {
      failedRequests.push(msg.params.errorText || 'failed');
    }
    if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) {
      failedRequests.push(`${msg.params.response.status} ${msg.params.response.url}`);
    }
  };
  await send(ws, 'Runtime.enable');
  await send(ws, 'Network.enable');
  await send(ws, 'Page.enable');
  await send(ws, 'Page.navigate', { url: URL });
  await sleep(1500);

  // 1. Boot: title screen, no errors.
  check('boot: __game exposed', await evalJs(ws, `!!window.__game`));
  check('boot: title screen', (await evalJs(ws, `window.__game.state.screen`)) === 'title');
  check('boot: 12 systems / 60 sites', await evalJs(ws, `window.__game.state.sector.systems.length === 12 && window.__game.state.sector.sites.length === 60`));

  // 2. Launch with Enter.
  await tap(ws, 'Enter', 'Enter');
  await sleep(300);
  check('launch: play screen', (await evalJs(ws, `window.__game.state.screen`)) === 'play');

  // 3. Fly: hold W 2 s, ship must move and fuel must burn.
  const before = await evalJs(ws, `({x: window.__game.state.ship.x, y: window.__game.state.ship.y, f: window.__game.state.ship.fuel, t: window.__game.state.time})`);
  await sendKey(ws, 'keyDown', 'KeyW', 'w');
  await sleep(2000);
  await sendKey(ws, 'keyUp', 'KeyW', 'w');
  const after = await evalJs(ws, `({x: window.__game.state.ship.x, y: window.__game.state.ship.y, f: window.__game.state.ship.fuel, t: window.__game.state.time})`);
  const moved = Math.hypot(after.x - before.x, after.y - before.y);
  check('fly: ship moves under thrust', moved > 50, `moved ${moved.toFixed(0)}u`);
  check('fly: fuel burns', after.f < before.f, `${before.f.toFixed(1)} -> ${after.f.toFixed(1)}`);
  check('fly: mission clock runs', after.t > before.t, `${before.t.toFixed(1)}s -> ${after.t.toFixed(1)}s`);

  // 4. Scan at spawn: home system (5 sites) starts revealed, so a scan
  // charts HELIX but reveals nothing new. Then fly to system 1 and scan
  // again: new sites must be revealed there.
  const scanBefore = await evalJs(ws, `window.__game.state.sector.sites.filter(s=>s.revealed).length`);
  await tap(ws, 'Space', ' ');
  await sleep(300);
  const scanAfter = await evalJs(ws, `({rev: window.__game.state.sector.sites.filter(s=>s.revealed).length, charted: window.__game.state.systemsCharted, cd: window.__game.state.scanCooldown})`);
  check('scan: fires (cooldown set)', scanAfter.cd > 0, `cooldown ${scanAfter.cd.toFixed(1)}s`);
  check('scan: charts home system', scanAfter.charted >= 1, `charted ${scanAfter.charted}`);
  await evalJs(ws, `(async () => {
    const G = window.__game.state;
    const sys = G.sector.systems[1];
    G.ship.x = sys.x + 200; G.ship.y = sys.y; G.ship.vx = 0; G.ship.vy = 0;
    G.scanCooldown = 0;
  })()`);
  await sleep(300);
  await tap(ws, 'Space', ' ');
  await sleep(300);
  const scan2 = await evalJs(ws, `({rev: window.__game.state.sector.sites.filter(s=>s.revealed).length, charted: window.__game.state.systemsCharted})`);
  check('scan: reveals new sites at system 1', scan2.rev > scanAfter.rev, `${scanAfter.rev} -> ${scan2.rev} revealed`);
  check('scan: charts system 1', scan2.charted >= 2, `charted ${scan2.charted}`);

  // 5. Survey: teleport next to a revealed site, hold E.
  const survey = await evalJs(ws, `(async () => {
    const G = window.__game.state;
    const site = G.sector.sites.find(s => s.revealed && !s.done);
    if (!site) return 'no-site';
    G.ship.x = site.x - 40; G.ship.y = site.y; G.ship.vx = 0; G.ship.vy = 0;
    return site.id;
  })()`);
  check('survey: site found', survey !== 'no-site');
  if (survey !== 'no-site') {
    const sitesBefore = await evalJs(ws, `window.__game.state.sitesSurveyed`);
    await sendKey(ws, 'keyDown', 'KeyE', 'e');
    await sleep(4200);
    await sendKey(ws, 'keyUp', 'KeyE', 'e');
    const sitesAfter = await evalJs(ws, `window.__game.state.sitesSurveyed`);
    check('survey: completes and counts', sitesAfter === sitesBefore + 1, `${sitesBefore} -> ${sitesAfter}`);
    check('survey: pays credits', await evalJs(ws, `window.__game.state.earned.credits > 0`));
    check('survey: log has discovery', await evalJs(ws, `window.__game.state.log.some(e => e.text.includes('DISCOVERED'))`));
  }

  // 6. Depot: teleport to HELIX depot, F sells+refuels, C takes a contract, U buys upgrade.
  await evalJs(ws, `(async () => {
    const G = window.__game.state;
    const sys = G.sector.systems[0];
    G.ship.x = sys.x + 150; G.ship.y = sys.y - 120; G.ship.vx = 0; G.ship.vy = 0;
    G.ship.fuel = 20; G.res.ore = 10; G.res.credits = 500;
  })()`);
  await sleep(200);
  const depotBefore = await evalJs(ws, `({f: window.__game.state.ship.fuel, c: window.__game.state.res.credits})`);
  await tap(ws, 'KeyF', 'f');
  await sleep(200);
  const depotAfter = await evalJs(ws, `({f: window.__game.state.ship.fuel, c: window.__game.state.res.credits})`);
  check('depot: F sells ore + refuels', depotAfter.f > depotBefore.f && depotAfter.c !== depotBefore.c, `fuel ${depotBefore.f}->${depotAfter.f.toFixed(0)}, credits ${depotBefore.c}->${depotAfter.c}`);
  await tap(ws, 'KeyC', 'c');
  await sleep(200);
  check('depot: C accepts a contract', await evalJs(ws, `window.__game.state.activeContracts.length === 1`));
  await tap(ws, 'KeyU', 'u');
  await sleep(200);
  check('depot: U buys cheapest upgrade', await evalJs(ws, `window.__game.state.upgrades.length === 1`), `upgrades: ${await evalJs(ws, `window.__game.state.upgrades.join(',')`)}`);

  // 7. Target cycling + route readout.
  await tap(ws, 'Tab', 'Tab');
  await sleep(150);
  const route = await evalJs(ws, `(async () => {
    const G = window.__game.state;
    return G.target ? {kind: G.target.kind, fuel: Math.round(0)} : null;
  })()`);
  check('nav: Tab sets a target', !!route, route ? route.kind : 'none');

  // 8. Pause + help screens.
  await tap(ws, 'KeyP', 'p');
  await sleep(150);
  check('pause: P pauses', await evalJs(ws, `window.__game.state.paused === true`));
  await tap(ws, 'KeyP', 'p');
  await sleep(150);
  check('pause: P resumes', await evalJs(ws, `window.__game.state.paused === false`));
  await tap(ws, 'KeyH', 'h');
  await sleep(150);
  check('help: H opens help', (await evalJs(ws, `window.__game.state.screen`)) === 'help');
  await tap(ws, 'KeyH', 'h');
  await sleep(150);
  check('help: H closes help', (await evalJs(ws, `window.__game.state.screen`)) === 'play');

  // 9. Flare: force the warning, shelter at the depot, wait it out.
  await evalJs(ws, `(async () => { const G = window.__game.state; G.flare.nextIn = 0.5; G.flare.warnIn = 0; })()`);
  await sleep(1200);
  check('flare: warning fires', await evalJs(ws, `window.__game.state.flare.warnIn > 0`));
  const hullBefore = await evalJs(ws, `window.__game.state.ship.hull`);
  const timeBefore = await evalJs(ws, `window.__game.state.time`);
  await sleep(36000); // warning 30 s + 3 s burn + starfall
  const hullAfter = await evalJs(ws, `window.__game.state.ship.hull`);
  check('flare: sheltered at depot, no damage', hullAfter >= hullBefore, `hull ${hullBefore} -> ${hullAfter}`);
  check('flare: starfall spawns after flare', await evalJs(ws, `window.__game.state.sector.starfallCount >= 1`), `starfall fields: ${await evalJs(ws, `window.__game.state.sector.starfallCount`)}`);
  const timeAfter = await evalJs(ws, `window.__game.state.time`);
  check('flare: game loop alive after flare (no rAF kill)', timeAfter > timeBefore + 30, `time ${timeBefore.toFixed(0)} -> ${timeAfter.toFixed(0)}`);

  // 10. Score formula sanity on live state.
  const score = await evalJs(ws, `(async () => {
    const G = window.__game.state;
    const total = G.systemsCharted*800 + G.sitesSurveyed*420 + G.contractsDone*1200 + G.earned.relics*2000 + Math.floor(G.earned.credits/10);
    return total;
  })()`);
  check('score: live state computes', typeof score === 'number' && score > 0, `score ${score}`);

  // 11. No console errors, no failed requests (the whole run).
  check('console: zero errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  check('network: zero failed requests', failedRequests.length === 0, failedRequests.slice(0, 3).join(' | '));

  ws.close();
} catch (e) {
  console.log('FAIL harness error — ' + (e?.message || e));
  failures.push('harness');
} finally {
  chrome.kill();
}

console.log(failures.length === 0 ? 'PLAY-TEST: ALL PASS' : `PLAY-TEST: ${failures.length} FAILURES: ${failures.join(', ')}`);
process.exit(failures.length === 0 ? 0 : 1);
