// input.js — keyboard + mouse, read the same frame they are pressed.
// Movement: WASD or arrow keys. Fire: hold Space or the mouse button.
// Dash: Shift (or right mouse button). P pauses, M mutes, R restarts from
// game over, Enter starts. The mouse also steers: moving it sets a target
// the wisp drifts toward, so mouse-only play works too.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, moved: false, rightDown: false };

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 800 / rect.height;
    return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
    mouse.rightDown = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = toGameCoords(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toGameCoords(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = true;
    if (event.button === 2) mouse.rightDown = true;
    else mouse.down = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 2) mouse.rightDown = false;
    else mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    mouse,
    // Held-down state, checked every frame.
    isDown(code) {
      return keys.has(code);
    },
    moveAxis() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      return { x, y };
    },
    firing() {
      return keys.has('Space') || mouse.down;
    },
    dashHeld() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight') || mouse.rightDown;
    },
    // Edge-triggered: true only on the frame the key went down.
    wasPressed(code) {
      return pressed.has(code);
    },
    endFrame() {
      pressed.clear();
    },
  };
}
