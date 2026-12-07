// Keyboard and mouse input for Golden Hour Cup: WASD or arrows to move Lark,
// X to pass, Space to shoot, Shift to sprint-dribble. The on-screen buttons
// (PASS / SHOOT / DRIBBLE) are real <button> elements the mouse can click, so
// the game plays with keyboard and mouse alike.

const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  pass: ['KeyX'],
  shoot: ['Space'],
  sprint: ['ShiftLeft', 'ShiftRight'],
};

export function createInput() {
  return {
    mx: 0, my: 0, sprint: false,
    passQueued: false, shootQueued: false, dribbleQueued: false,
    keys: new Set(),
    pointer: { x: 0, y: 0, down: false },
  };
}

function readDirection(input) {
  const k = input.keys;
  const left = KEYS.left.some((c) => k.has(c));
  const right = KEYS.right.some((c) => k.has(c));
  const up = KEYS.up.some((c) => k.has(c));
  const down = KEYS.down.some((c) => k.has(c));
  // Up the screen is up the pitch (toward the far goal); down is back.
  // Diagonals keep their full speed: the direction is normalised by the caller.
  input.mx = (right ? 1 : 0) - (left ? 1 : 0);
  input.my = (up ? 1 : 0) - (down ? 1 : 0);
  input.sprint = KEYS.sprint.some((c) => k.has(c));
}

export function attachInput(input, canvas, buttons) {
  const down = (e) => {
    if (e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    if (KEYS.pass.includes(e.code)) input.passQueued = true;
    if (KEYS.shoot.includes(e.code)) input.shootQueued = true;
    readDirection(input);
  };
  const up = (e) => {
    input.keys.delete(e.code);
    readDirection(input);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => { input.keys.clear(); readDirection(input); });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.pointer.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.pointer.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('pointerdown', (e) => {
    input.pointer.down = true;
    const r = canvas.getBoundingClientRect();
    input.pointer.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.pointer.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  window.addEventListener('pointerup', () => { input.pointer.down = false; });
  // Clicking a control button is the same as pressing its key: the buttons
  // are real <button> elements, so mouse players never touch the keyboard.
  if (buttons) {
    if (buttons.pass) buttons.pass.addEventListener('click', () => { input.passQueued = true; });
    if (buttons.shoot) buttons.shoot.addEventListener('click', () => { input.shootQueued = true; });
    if (buttons.dribble) buttons.dribble.addEventListener('click', () => { input.dribbleQueued = true; });
  }
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

/** Take the edge-triggered actions out of the queue once the step has seen them. */
export function takeActions(input) {
  const out = { pass: input.passQueued, shoot: input.shootQueued, dribble: input.dribbleQueued };
  input.passQueued = false; input.shootQueued = false; input.dribbleQueued = false;
  return out;
}
