// Keyboard + mouse input. Keys are one-shot consumed: a press fires once,
// so Space/F/C/U/Tab can never be swallowed by a cleared key set.
const held = {};
const pressed = new Set();
let mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

export const KEYS = {
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
};

export function attachInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    if (!held[e.code]) pressed.add(e.code);
    held[e.code] = true;
  });
  window.addEventListener('keyup', (e) => { held[e.code] = false; });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.clicked = true;
    mouse.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.clickY = (e.clientY - r.top) * (canvas.height / r.height);
  });
}

// Directional state for this frame.
export function readInput() {
  return {
    up: KEYS.up.some((k) => held[k]),
    down: KEYS.down.some((k) => held[k]),
    left: KEYS.left.some((k) => held[k]),
    right: KEYS.right.some((k) => held[k]),
  };
}

// True once for the frame the key went down, then consumed.
export function consume(code) {
  if (pressed.has(code)) { pressed.delete(code); return true; }
  return false;
}

// True while the key is physically held down (not one-shot).
export function isHeld(code) { return !!held[code]; }

export function consumeClick() {
  if (mouse.clicked) {
    mouse.clicked = false;
    return { x: mouse.clickX, y: mouse.clickY };
  }
  return null;
}

export function endFrame() { pressed.clear(); }
