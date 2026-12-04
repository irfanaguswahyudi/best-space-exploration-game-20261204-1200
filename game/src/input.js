// STARFALL PROSPECTOR — keyboard + mouse input, one object.
// Keys are read per fixed step by main.js; edge-triggered actions
// (scan, survey, pause...) are consumed once via `pressed`.
const KEYS = {};

export const input = {
  thrust: false, brake: false, left: false, right: false,
  pressed: new Set(),
  mouse: { x: 0, y: 0, clicked: false },
};

const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyS: 'brake', ArrowDown: 'brake',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function bindInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    KEYS[e.code] = true;
    input.pressed.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    KEYS[e.code] = false;
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(KEYS)) KEYS[k] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * 1280;
    input.mouse.y = ((e.clientY - r.top) / r.height) * 800;
  });
  canvas.addEventListener('click', () => {
    input.mouse.clicked = true;
    input.pressed.add('MouseClick');
  });
}

export function pollInput() {
  input.thrust = !!(KEYS.KeyW || KEYS.ArrowUp);
  input.brake = !!(KEYS.KeyS || KEYS.ArrowDown);
  input.left = !!(KEYS.KeyA || KEYS.ArrowLeft);
  input.right = !!(KEYS.KeyD || KEYS.ArrowRight);
}

export function wasPressed(code) {
  return input.pressed.has(code);
}

// Consume an edge press once: returns true the first time it is read in a
// frame, so a key is never double-fired by screenKeys + step in one frame.
export function consume(code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

export function keyHeld(code) {
  return !!KEYS[code];
}

export function endStep() {
  input.pressed.clear();
  input.mouse.clicked = false;
}
