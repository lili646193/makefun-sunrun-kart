// Keyboard + mouse input with a one-frame press buffer and pointer driving.
const BINDINGS = {
  gas: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  drift: ['ShiftLeft', 'ShiftRight', 'KeyJ'],
  item: ['Space'],
  start: ['Enter'],
  restart: ['KeyR'],
  title: ['Escape'],
  track: ['KeyT'],
  zoom: ['KeyZ'],
  mute: ['KeyM'],
};
const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']);

export function createInput(canvas) {
  const down = new Set();
  const buffered = new Set();
  const pointer = { x: 640, y: 360, down: false, active: false, right: false };

  function onKeyDown(e) {
    if (PREVENT.has(e.code)) e.preventDefault();
    if (!down.has(e.code)) buffered.add(e.code);
    down.add(e.code);
  }
  function onKeyUp(e) { down.delete(e.code); }
  function onBlur() { down.clear(); pointer.down = false; }
  function pos(e) {
    const r = canvas.getBoundingClientRect();
    pointer.x = (e.clientX - r.left) * (canvas.width / r.width);
    pointer.y = (e.clientY - r.top) * (canvas.height / r.height);
    pointer.active = true;
  }
  function onMove(e) { pos(e); }
  function onDown(e) {
    pos(e);
    if (e.button === 0) { pointer.down = true; buffered.add('MouseLeft'); }
    if (e.button === 2) { pointer.right = true; buffered.add('MouseRight'); }
  }
  function onUp(e) {
    if (e.button === 0) pointer.down = false;
    if (e.button === 2) pointer.right = false;
  }
  function onContext(e) { e.preventDefault(); }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMove);
  canvas.addEventListener('mousedown', onDown);
  window.addEventListener('mouseup', onUp);
  canvas.addEventListener('contextmenu', onContext);

  const isDown = (action) => BINDINGS[action].some((c) => down.has(c));
  const consume = (action) => {
    for (const c of BINDINGS[action]) if (buffered.has(c)) { buffered.delete(c); return true; }
    if (action === 'start' && buffered.has('MouseLeft')) { buffered.delete('MouseLeft'); return true; }
    if (action === 'item' && buffered.has('MouseRight')) { buffered.delete('MouseRight'); return true; }
    return false;
  };
  const clearBuffer = () => buffered.clear();
  const playerInput = (ui) => {
    const steer = (isDown('right') ? 1 : 0) - (isDown('left') ? 1 : 0);
    let gas = isDown('gas') ? 1 : 0;
    let s = steer;
    if (pointer.down && ui.state === 'race') {
      const k = ui.player;
      if (k) {
        const desired = Math.atan2(pointer.y - k.y, pointer.x - k.x);
        const diff = Math.atan2(Math.sin(desired - k.angle), Math.cos(desired - k.angle));
        s = Math.max(-1, Math.min(1, diff * 2.4));
        gas = 1;
      }
    }
    return { gas, brake: isDown('brake') ? 1 : 0, steer: s, drift: isDown('drift'), useItem: consume('item') };
  };

  return { isDown, consume, clearBuffer, playerInput, pointer, down,
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('contextmenu', onContext);
    },
  };
}
