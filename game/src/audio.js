// STARFALL PROSPECTOR — procedural WebAudio: no audio assets, everything
// is synthesized. All calls are safe before any user gesture (the context
// resumes on first input) and safe in headless Chrome.
let ctx = null;
let muted = false;
let thrustNodes = null;

function ac() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch {
    return null;
  }
}

export function resumeAudio() {
  const c = ac();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (thrustNodes) stopThrust();
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
  const c = ac();
  if (!c || muted) return;
  try {
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  } catch { /* audio is cosmetic */ }
}

export function sfxScan() {
  tone(880, 0.5, 'sine', 0.10);
  tone(1320, 0.4, 'sine', 0.06, 0.08);
}

export function sfxDiscovery() {
  tone(523, 0.18, 'triangle', 0.14);
  tone(659, 0.18, 'triangle', 0.14, 0.09);
  tone(784, 0.35, 'triangle', 0.14, 0.18);
}

export function sfxContract() {
  tone(392, 0.15, 'square', 0.07);
  tone(523, 0.3, 'square', 0.07, 0.1);
}

export function sfxAlarm() {
  tone(220, 0.4, 'sawtooth', 0.10);
  tone(220, 0.4, 'sawtooth', 0.10, 0.5);
}

export function sfxHit() {
  tone(90, 0.25, 'sawtooth', 0.16);
}

export function sfxClick() {
  tone(660, 0.06, 'square', 0.05);
}

export function startThrust() {
  const c = ac();
  if (!c || muted || thrustNodes) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    const f = c.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(55, c.currentTime);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(320, c.currentTime);
    g.gain.setValueAtTime(0.05, c.currentTime);
    o.connect(f).connect(g).connect(c.destination);
    o.start();
    thrustNodes = { o, g };
  } catch { /* cosmetic */ }
}

export function stopThrust() {
  if (!thrustNodes) return;
  try {
    thrustNodes.g.gain.setValueAtTime(0, ctx.currentTime);
    thrustNodes.o.stop(ctx.currentTime + 0.1);
  } catch { /* cosmetic */ }
  thrustNodes = null;
}
