// input.js — keyboard + mouse driving, buffered action keys and global R/Esc/M/T/Z shortcuts.
export function createInput(canvas, actions) {
  const keys = new Set();
  const mouse = { down: false, x: 640, y: 360, right: false };
  let itemBuffer = 0, startBuffer = 0;

  const driveCodes = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']);

  window.addEventListener('keydown', (e) => {
    if (driveCodes.has(e.code)) e.preventDefault();
    keys.add(e.code);
    actions.unlock();
    if (e.repeat) return;
    if (e.code === 'KeyR') actions.restart();
    else if (e.code === 'Escape') actions.title();
    else if (e.code === 'KeyM') actions.mute();
    else if (e.code === 'KeyT') actions.nextTrack();
    else if (e.code === 'KeyZ') actions.camera();
    else if (e.code === 'Space') { itemBuffer = 0.14; actions.useItem(); }
    else if (e.code === 'Enter') { startBuffer = 0.14; actions.start(); }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * 1280 / r.width;
    mouse.y = (e.clientY - r.top) * 720 / r.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    actions.unlock();
    if (e.button === 0) { mouse.down = true; startBuffer = 0.14; actions.start(); }
    if (e.button === 2) { mouse.right = true; itemBuffer = 0.14; actions.useItem(); }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
    if (e.button === 2) mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    mouse,
    consumeStart() { const v = startBuffer > 0; startBuffer = 0; return v; },
    consumeItem() { const v = itemBuffer > 0; itemBuffer = 0; return v; },
    tick(dt) { itemBuffer = Math.max(0, itemBuffer - dt); startBuffer = Math.max(0, startBuffer - dt); },
    drive(kart) {
      let steer = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;
      let throttle = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW')) throttle += 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) throttle -= 1;
      let drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyJ');

      // Mouse steering: hold left button on the track to drive toward the cursor.
      if (mouse.down && steer === 0 && throttle === 0) {
        const want = Math.atan2(mouse.y - kart.y, mouse.x - kart.x);
        let diff = want - kart.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        steer = Math.max(-1, Math.min(1, diff * 2.0));
        throttle = 1;
        if (Math.abs(diff) > 0.35) drift = true;
      }
      return { steer, throttle, drift };
    },
  };
}
