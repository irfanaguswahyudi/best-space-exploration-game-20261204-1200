// STARFALL PROSPECTOR — boot, fixed-step loop, screens, shot mode.
// Shot mode (?shot=cover|route|survey|complete) renders one staged frame
// from a canonical save and sets window.__shotReady — no gameplay steps,
// so the screenshot is exactly the staged state.
import { CFG, UPGRADES } from './config.js';
import { newGame, serialize, deserialize, SAVE_KEY, logEvent } from './state.js';
import { stepShip, stepAsteroids, checkStranded } from './physics.js';
import { brakeAssist, cycleTarget } from './nav.js';
import { fireScan, surveyStep, startSurvey, checkDeadlines } from './scan.js';
import { stepFlare } from './hazards.js';
import { sellAll, refuel, buyUpgrade, availableContracts, acceptContract, atOutpost, recycleFailed } from './economy.js';
import { draw } from './render.js';
import { drawTitle, drawResults } from './ui.js';
import { input, bindInput, pollInput, consume, keyHeld, endStep } from './input.js';
import { resumeAudio, toggleMute, sfxScan, sfxDiscovery, sfxContract, sfxClick, startThrust, stopThrust } from './audio.js';
import { buildShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CFG.W;
canvas.height = CFG.H;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

let G;
if (shotName) {
  G = buildShot(shotName, seed);
} else {
  const saved = localStorage.getItem(SAVE_KEY);
  G = saved ? deserialize(saved) || newGame(seed) : newGame(seed);
  if (saved && G.screen === 'play') G.screen = 'title';
}

bindInput(canvas);

function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, serialize(G));
  } catch { /* storage may be unavailable */ }
}

function launch() {
  G.screen = 'play';
  resumeAudio();
  sfxClick();
  logEvent(G, 'LAUNCH — survey vessel STARFALL-1 away from HELIX depot.', 'info');
  logEvent(G, 'Scan (SPACE) to reveal sites. Survey (E) up close.', 'info');
}

function restart() {
  G = newGame(G.seed);
  G.screen = 'play';
  saveGame();
}

function depotAction() {
  if (!atOutpost(G)) {
    logEvent(G, 'No depot here — refuel and trade only at a DEPOT (gold hexagon).', 'info');
    return;
  }
  const sold = sellAll(G);
  const fueled = refuel(G);
  if (sold === 0 && fueled === 0) logEvent(G, 'DEPOT — nothing to sell, tank full or no credits.', 'info');
  saveGame();
}

function contractAction() {
  if (!atOutpost(G)) {
    logEvent(G, 'Contracts are taken at a depot (press C there).', 'info');
    return;
  }
  const avail = availableContracts(G);
  if (avail.length === 0) {
    logEvent(G, 'No contracts available right now.', 'info');
    return;
  }
  if (acceptContract(G, avail[0].id)) sfxContract();
}

function upgradeAction() {
  if (!atOutpost(G)) {
    logEvent(G, 'Upgrades are installed at a depot (press U there).', 'info');
    return;
  }
  // Cheapest affordable upgrade the ship does not own yet.
  const owned = new Set(G.upgrades);
  const cand = UPGRADES.filter((u) => !owned.has(u.id) && G.res.credits >= u.cost)
    .sort((a, b) => a.cost - b.cost)[0];
  if (!cand) {
    logEvent(G, 'No affordable upgrade — earn credits first.', 'info');
    return;
  }
  if (buyUpgrade(G, cand.id)) sfxContract();
}

// Fixed-step update (dt = 1/60). One place owns the tick order.
function step(dt) {
  if (G.screen !== 'play' || G.paused) return;
  G.time += dt;
  pollInput();
  // Thrust audio follows the input.
  if (input.thrust && G.ship.fuel > 0) startThrust();
  else stopThrust();
  stepShip(G, input, dt);
  if (input.brake) brakeAssist(G, dt);
  stepAsteroids(G, dt);
  stepFlare(G, dt);
  checkDeadlines(G);
  recycleFailed(G);
  if (G.scanCooldown > 0) G.scanCooldown -= dt;
  // Scan pulse visuals.
  if (G.fx.scan) {
    G.fx.scan.t += dt;
    G.fx.scan.r = Math.min(G.fx.scan.max, G.fx.scan.r + (G.fx.scan.max / 0.9) * dt);
    if (G.fx.scan.t > 1) G.fx.scan = null;
  }
  if (G.fx.banner) G.fx.banner.t += dt;
  if (G.fx.shake > 0) G.fx.shake = Math.max(0, G.fx.shake - dt * 1.4);
  // Survey: hold E near a site.
  if (keyHeld('KeyE')) {
    startSurvey(G);
    if (surveyStep(G, dt) >= 1) sfxDiscovery();
  } else if (G.fx.survey) {
    G.fx.survey = null;
  }
  // Edge-triggered actions (consumed once per frame, never double-fired).
  if (consume('Space') && fireScan(G)) sfxScan();
  if (consume('Tab')) cycleTarget(G);
  if (consume('KeyF')) depotAction();
  if (consume('KeyC')) contractAction();
  if (consume('KeyU')) upgradeAction();
  // Camera follows the ship.
  const k = 1 - Math.exp(-4 * dt);
  G.cam.x += (G.ship.x - G.cam.x) * k;
  G.cam.y += (G.ship.y - G.cam.y) * k;
  checkStranded(G);
}

// Screen-level keys (title / help / results / pause).
// NOTE: wasPressed used to be cleared here by endStep() BEFORE step() ran,
// which silently swallowed Space/F/C/U/Tab in real play. Screen keys now
// consume their own codes; gameplay keys are consumed in step().
function screenKeys() {
  if (consume('Enter') && G.screen === 'title') launch();
  if (input.mouse.clicked && G.screen === 'title') launch();
  if (consume('KeyH')) {
    if (G.screen === 'play') G.screen = 'help';
    else if (G.screen === 'help') G.screen = 'play';
    sfxClick();
  }
  if (consume('Escape') && G.screen === 'help') G.screen = 'play';
  if (consume('KeyP') && G.screen === 'play') {
    G.paused = !G.paused;
    sfxClick();
  }
  if (consume('KeyR') && (G.screen === 'results' || G.screen === 'play')) restart();
  if (consume('KeyM')) toggleMute();
}

// ---------------- shot mode ----------------
if (shotName) {
  // Advance visuals only (banner, scan ring) for a fixed number of ticks,
  // then render once and signal readiness. No gameplay steps run.
  for (let i = 0; i < 30; i++) {
    if (G.fx.banner) G.fx.banner.t += 1 / 60;
    if (G.fx.scan) {
      G.fx.scan.t += 1 / 60;
      G.fx.scan.r = Math.min(G.fx.scan.max, G.fx.scan.r + (G.fx.scan.max / 0.9) * (1 / 60));
    }
  }
  if (G.screen === 'results') drawResults(G, ctx);
  else if (G.screen === 'title') drawTitle(G, ctx);
  else draw(G, ctx);
  window.__shotReady = true;
} else {
  // ---------------- normal play ----------------
  let last = performance.now();
  let acc = 0;
  const DT = 1 / 60;
  let saveTimer = 0;
  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += elapsed;
    screenKeys();
    while (acc >= DT) {
      step(DT);
      acc -= DT;
    }
    if (G.screen === 'title') drawTitle(G, ctx);
    else if (G.screen === 'results') drawResults(G, ctx);
    else draw(G, ctx);
    // Any edge press not consumed this frame is dropped here, once per
    // frame, so a held key can never fire twice or leak into the next frame.
    endStep();
    saveTimer += elapsed;
    if (saveTimer > 30 && G.screen === 'play') {
      saveTimer = 0;
      saveGame();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Exposed for the headless play-test harness (not part of the game).
window.__game = {
  get state() { return G; },
  launch, restart,
};
