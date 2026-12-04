// STARFALL PROSPECTOR — play tests in headless Chromium via CDP.
// 30 checks: serve responses, 4 staged screenshots (?shot=), live input
// (thrust/scan/nav/pause/help/mute/restart), save, no console errors,
// no external requests. Run: node play-test.mjs  (exit 0 = 30/30).
// Spawns its own serve.ts (PORT 8123) and headless Chrome, kills both after.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = 8123;
const BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = [
  ['cover', '1-cover.jpg'],
  ['route', '2-route.jpg'],
  ['survey', '3-survey.jpg'],
  ['complete', '4-complete.jpg'],
];

let pass = 0, fail = 0;
const errors = [];      // console errors / exceptions across all targets
const extRequests = []; // non-localhost requests across all targets
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`  PASS ${name}`); }
  else { fail++; console.log(`  FAIL ${name} ${detail}`); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- JPEG dimension parse (SOF0) ---
function jpegDims(buf) {
  for (let i = 2; i < buf.length - 9; i++) {
    if (buf[i] === 0xff && buf[i + 1] === 0xc0) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
  }
  return null;
}

// --- CDP client over one target's WebSocket ---
class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== undefined && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id);
        this.pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        errors.push('console.error: ' + JSON.stringify(m.params.args?.map((a) => a.value ?? a.description)));
      } else if (m.method === 'Runtime.exceptionThrown') {
        errors.push('exception: ' + JSON.stringify(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text));
      } else if (m.method === 'Network.requestWillBeSent') {
        const u = m.params.request.url;
        if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) extRequests.push(u);
      }
    };
    this.open = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
  }
  async send(method, params = {}) {
    await this.open;
    const id = ++this.id;
    const p = new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
    this.ws.send(JSON.stringify({ id, method, params }));
    return p;
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    return r.result?.value;
  }
  async key(code, key, type = 'keyDown') {
    await this.send('Input.dispatchKeyEvent', { type, code, key });
    if (type === 'keyDown') await this.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key });
  }
  async keyHold(code, key, ms) {
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key });
    await sleep(ms);
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key });
  }
  async shot() {
    const r = await this.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
    return Buffer.from(r.data, 'base64');
  }
  close() { try { this.ws.close(); } catch {} }
}

async function newTarget(url) {
  const res = await fetch(`http://127.0.0.1:9222/json/new?about:blank`, { method: 'PUT' });
  const t = await res.json();
  const cdp = new CDP(t.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url });
  return { cdp, id: t.id };
}

async function waitFor(cdp, expr, timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await cdp.eval(expr)) return true;
    await sleep(250);
  }
  return false;
}

let server, chrome;
try {
  // --- Serve the game ---
  server = spawn('node', ['serve.ts'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  chrome = spawn(process.env.CHROME_BIN || '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell', [
    '--remote-debugging-port=9222', '--no-sandbox',
    '--disable-gpu', '--window-size=1280,800',
    '--user-data-dir=/tmp/chrome-starfall-playtest', 'about:blank',
  ], { stdio: 'ignore' });
  // Wait for both.
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`${BASE}/`); if (r.ok) break; } catch {}
    await sleep(200);
  }
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch('http://127.0.0.1:9222/json/version'); if (r.ok) break; } catch {}
    await sleep(200);
  }

  // --- Serve checks (4) ---
  {
    const r1 = await fetch(`${BASE}/`);
    check('serve: / responds 200', r1.status === 200);
    const r2 = await fetch(`${BASE}/src/main.js`);
    check('serve: /src/main.js responds 200', r2.status === 200);
    const r3 = await fetch(`${BASE}/src/config.js`);
    check('serve: /src/config.js responds 200', r3.status === 200);
    const html = await r1.text();
    check('serve: index.html has no external refs', !/https?:\/\//.test(html) && !/src="http/.test(html));
  }

  // --- Screenshot checks (12): 4 shots x ready/size/dims ---
  mkdirSync(join(ROOT, 'screenshots'), { recursive: true });
  for (const [shot, file] of SHOTS) {
    const { cdp, id } = await newTarget(`${BASE}/?shot=${shot}`);
    const ready = await waitFor(cdp, 'window.__shotReady === true');
    check(`shot ${shot}: __shotReady`, ready);
    const buf = await cdp.shot();
    writeFileSync(join(ROOT, 'screenshots', file), buf);
    check(`shot ${shot}: ${file} <= 256 KiB (${buf.length} B)`, buf.length <= 262144);
    const dims = jpegDims(buf);
    check(`shot ${shot}: ${file} is 1280x800`, dims?.w === 1280 && dims?.h === 800);
    cdp.close();
    await fetch(`http://127.0.0.1:9222/json/close/${id}`);
  }

  // --- Live interaction (10) on one fresh target ---
  const { cdp } = await newTarget(`${BASE}/`);
  await waitFor(cdp, 'window.__starfall !== undefined');
  await sleep(500);
  check('play: canvas is 1280x800', await cdp.eval(`document.getElementById('game').width === 1280 && document.getElementById('game').height === 800`));
  {
    const buf = await cdp.shot();
    check('play: title screen renders (non-blank)', buf.length > 8000);
  }
  await cdp.key('Enter', 'Enter');
  await sleep(300);
  check('play: Enter starts the game', await cdp.eval(`window.__starfall.screen() === 'play'`));
  await cdp.keyHold('KeyW', 'w', 700);
  check('play: W thrust burns fuel', await cdp.eval(`window.__starfall.fuel() < 100`));
  await cdp.key('Space', ' ');
  await sleep(100);
  check('play: Space scan fires a pulse', await cdp.eval(`window.__starfall.scanPulse() > 0`));
  await cdp.key('KeyJ', 'j');
  await sleep(200);
  check('play: J opens the nav panel', await cdp.eval(`window.__starfall.navOpen() === true`));
  await cdp.key('Escape', 'Escape');
  await cdp.key('KeyP', 'p');
  await sleep(200);
  const paused = await cdp.eval(`window.__starfall.screen() === 'pause'`);
  await cdp.key('KeyP', 'p');
  await sleep(200);
  const resumed = await cdp.eval(`window.__starfall.screen() === 'play'`);
  check('play: P pauses and resumes', paused && resumed);
  await cdp.key('KeyH', 'h');
  await sleep(200);
  const helped = await cdp.eval(`window.__starfall.helpOpen() === true`);
  await cdp.key('Escape', 'Escape');
  await sleep(200);
  const helpedOff = await cdp.eval(`window.__starfall.helpOpen() === false`);
  check('play: H opens help, Esc closes it', helped && helpedOff);
  await cdp.key('KeyM', 'm');
  await sleep(150);
  const muted = await cdp.eval(`window.__starfall.muted() === true`);
  await cdp.key('KeyM', 'm');
  await sleep(150);
  const unmuted = await cdp.eval(`window.__starfall.muted() === false`);
  check('play: M toggles mute', muted && unmuted);
  await cdp.key('KeyR', 'r');
  await sleep(300);
  check('play: R restarts (fuel back to 100)', await cdp.eval(`window.__starfall.fuel() === 100`));
  // Save: dispatch beforeunload, then the save key must exist.
  await cdp.eval(`window.dispatchEvent(new Event('beforeunload'))`);
  await sleep(200);
  check('play: save written to localStorage', await cdp.eval(`localStorage.getItem('starfall-prospector-save-v1') !== null`));
  cdp.close();

  // --- Global checks (3) ---
  check('play: zero console errors / exceptions', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('play: zero external (non-localhost) requests', extRequests.length === 0, extRequests.slice(0, 3).join(', '));
  {
    const { cdp: c2 } = await newTarget(`${BASE}/?shot=complete`);
    await waitFor(c2, 'window.__shotReady === true');
    check('shot complete: results screen shown', await c2.eval(`window.__starfall.screen() === 'results'`));
    c2.close();
  }
} finally {
  try { chrome?.kill('SIGKILL'); } catch {}
  try { server?.kill('SIGKILL'); } catch {}
}

console.log(`\nplay-test: ${pass}/30 passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
