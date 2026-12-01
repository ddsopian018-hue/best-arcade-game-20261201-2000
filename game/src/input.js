// Keyboard + mouse state, one object the game loop reads every frame.
// Movement keys are tracked as a set so diagonals and key rollover just work.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 480, y: 300, down: false };
  let pressed = new Set(); // edge-triggered keys, consumed by the loop

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    Space: 'fire',
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    const action = KEYMAP[e.code];
    if (action) keys.add(action);
    if (['Enter', 'KeyR', 'KeyP', 'KeyM'].includes(e.code) && !e.repeat) pressed.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  });
  window.addEventListener('blur', () => keys.clear());

  function updateMouse(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  }
  canvas.addEventListener('mousemove', updateMouse);
  canvas.addEventListener('mousedown', (e) => { updateMouse(e); mouse.down = true; });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    keys, mouse,
    get firing() { return keys.has('fire') || mouse.down; },
    // True once per physical press; the loop clears it after reading.
    wasPressed(code) { return pressed.has(code); },
    clearPressed() { pressed.clear(); },
  };
}
