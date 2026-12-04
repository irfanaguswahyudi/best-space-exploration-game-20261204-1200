// Procedural WebAudio: thrust hum, scan ping, discovery chime, flare alarm.
// No audio files, no network — everything is synthesized.
let ctx = null;
let hum = null;
let humGain = null;
let muted = false;

function ensure() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function setMuted(m) { muted = m; if (humGain) humGain.gain.value = 0; }
export function isMuted() { return muted; }

export function setThrust(on) {
  if (muted) { if (humGain) humGain.gain.value = 0; return; }
  const ac = ensure();
  if (!ac) return;
  if (on && !hum) {
    hum = ac.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.value = 55;
    humGain = ac.createGain();
    humGain.gain.value = 0.0;
    hum.connect(humGain).connect(ac.destination);
    hum.start();
  }
  if (humGain) humGain.gain.value = on ? 0.05 : 0.0;
}

function blip(freq, dur, type = 'sine', vol = 0.12, when = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(ac.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

export function playScan() { blip(880, 0.35, 'sine', 0.1); blip(1320, 0.25, 'sine', 0.06, 0.08); }
export function playDiscovery() { blip(523, 0.2, 'sine', 0.12); blip(659, 0.2, 'sine', 0.12, 0.09); blip(784, 0.35, 'sine', 0.12, 0.18); }
export function playAlarm() { blip(220, 0.3, 'square', 0.07); blip(220, 0.3, 'square', 0.07, 0.35); }
export function playDock() { blip(392, 0.25, 'triangle', 0.1); }
export function playJump() { blip(330, 0.4, 'sine', 0.1); blip(660, 0.3, 'sine', 0.08, 0.15); }
