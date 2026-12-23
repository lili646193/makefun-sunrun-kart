// hud.js — high-contrast lap/position/time readout, drift gauge, item slot, minimap and keybind strip.
import { W, H, LAPS, KART_COUNT, ITEMS, DRIFT_FULL, DRIFT_MARKS } from './config.js';
import { DRIFT_TIERS } from './physics.js';

export function formatTime(t) {
  if (t === null || t === undefined || !isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60), s = Math.floor(t % 60), cs = Math.floor((t * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function panel(ctx, x, y, w, h, alpha = 0.88) {
  ctx.fillStyle = `rgba(11,16,28,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,74,0.75)'; ctx.lineWidth = 2; ctx.stroke();
}

function keycap(ctx, x, y, label, w) {
  ctx.fillStyle = '#f4f7fb';
  ctx.beginPath(); ctx.roundRect(x, y, w, 22, 4); ctx.fill();
  ctx.fillStyle = '#9aa9bd';
  ctx.fillRect(x + 1, y + 19, w - 2, 3);
  ctx.fillStyle = '#152033';
  ctx.font = '900 12px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + 11);
  return x + w + 5;
}

export function drawHud(ctx, world, opts = {}) {
  const p = world.player;
  const rank = world.karts.filter(k => !k.finished && k.progress > p.progress).length + 1;
  const time = world.phase === 'countdown' ? 0 : world.raceTime;
  const accent = world.track.spec.palette.accent;

  // --- Top-left: lap / position / time ---
  panel(ctx, 30, 30, 318, 116);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb2cc';
  ctx.font = '800 13px Arial, sans-serif';
  ctx.fillText('LAP', 46, 50);
  ctx.fillText('POS', 184, 50);
  ctx.fillStyle = '#ffd24a';
  ctx.font = '900 38px "Arial Black", Arial, sans-serif';
  ctx.fillText(`${Math.min(p.lap, LAPS)}/${LAPS}`, 44, 82);
  ctx.fillStyle = rank === 1 ? '#7be3e0' : '#ffffff';
  ctx.fillText(`${rank}/${KART_COUNT}`, 180, 82);
  ctx.fillStyle = '#e7eef7';
  ctx.font = '800 17px Arial, sans-serif';
  ctx.fillText(`TIME ${formatTime(time)}`, 46, 124);
  ctx.fillStyle = '#9fb2cc';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText(`BEST ${formatTime(p.bestLap)}`, 196, 124);

  // --- Top-right: circuit minimap (whole track + all 10 karts in one frame) ---
  const mx = 1012, my = 30, mw = 238, mh = 166;
  panel(ctx, mx, my, mw, mh);
  const pts = world.track.pts;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const q of pts) {
    minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
    minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
  }
  const pad = 16, scale = Math.min((mw - pad * 2) / (maxX - minX), (mh - pad * 2 - 18) / (maxY - minY));
  const ox = mx + (mw - (maxX - minX) * scale) / 2 - minX * scale;
  const oy = my + 22 + (mh - 22 - (maxY - minY) * scale) / 2 - minY * scale;
  ctx.fillStyle = accent;
  ctx.font = '900 12px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.track.spec.name, mx + 12, my + 13);
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 3) {
    const X = ox + pts[i].x * scale, Y = oy + pts[i].y * scale;
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = '#e6edf7'; ctx.lineWidth = 2.5; ctx.stroke();
  if (world.track.shortcut) {
    ctx.beginPath();
    for (let i = 0; i < world.track.shortcut.line.length; i += 2) {
      const q = world.track.shortcut.line[i];
      const X = ox + q.x * scale, Y = oy + q.y * scale;
      if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    }
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
  }
  for (const k of world.karts) {
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(ox + k.x * scale, oy + k.y * scale, k.isPlayer ? 5.5 : 3.8, 0, 6.28); ctx.fill();
    if (k.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  }

  // --- Bottom-left: drift charge gauge ---
  const gx = 30, gy = 548, gw = 356, gh = 106;
  panel(ctx, gx, gy, gw, gh);
  ctx.fillStyle = '#e7eef7';
  ctx.textAlign = 'left';
  ctx.font = '900 14px Arial, sans-serif';
  ctx.fillText('DRIFT CHARGE', gx + 14, gy + 20);
  const tier = DRIFT_TIERS[p.tier];
  ctx.fillStyle = p.tier > 0 ? tier.color : '#8fa3be';
  ctx.textAlign = 'right';
  ctx.font = '900 15px "Arial Black", Arial, sans-serif';
  ctx.fillText(p.tier > 0 ? `${tier.name} READY` : (p.drifting ? 'CHARGING…' : 'HOLD SHIFT'), gx + gw - 14, gy + 20);

  const bx = gx + 14, by = gy + 36, bw = gw - 28, bh = 24;
  ctx.fillStyle = '#1d2638';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 6); ctx.fill();
  const fill = Math.min(1, p.charge / DRIFT_FULL);
  const fillColor = p.tier >= 3 ? '#ff4df0' : (p.tier === 2 ? '#ffb83c' : (p.tier === 1 ? '#62d8ff' : '#ffd24a'));
  if (fill > 0) {
    ctx.fillStyle = fillColor;
    ctx.beginPath(); ctx.roundRect(bx, by, Math.max(6, bw * fill), bh, 6); ctx.fill();
  }
  // Tier markers.
  for (const t of [DRIFT_MARKS[0] / DRIFT_FULL, DRIFT_MARKS[1] / DRIFT_FULL]) {
    ctx.fillStyle = 'rgba(11,16,28,0.85)';
    ctx.fillRect(bx + bw * t - 1, by, 2, bh);
  }
  ctx.fillStyle = '#9fb2cc';
  ctx.font = '700 11px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MINI', bx, gy + 78);
  ctx.textAlign = 'center'; ctx.fillText('SUPER', bx + bw * 0.44, gy + 78);
  ctx.textAlign = 'right'; ctx.fillText('ULTRA', bx + bw, gy + 78);
  if (p.boost > 0) {
    ctx.fillStyle = '#ffd24a';
    ctx.textAlign = 'center';
    ctx.font = '900 14px "Arial Black", Arial, sans-serif';
    ctx.fillText(`BOOST ${p.boost.toFixed(1)}s`, gx + gw / 2, gy + 96);
  }

  // --- Item slot (flashes on tile pickup) ---
  const ix = 400, iy = 548, iw = 118, ih = 106;
  panel(ctx, ix, iy, iw, ih);
  if (world.itemFlash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.itemFlash / 0.6);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(ix - 3, iy - 3, iw + 6, ih + 6, 14); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#9fb2cc';
  ctx.textAlign = 'center';
  ctx.font = '800 12px Arial, sans-serif';
  ctx.fillText('ITEM · SPACE', ix + iw / 2, iy + 17);
  if (p.item) {
    const it = ITEMS[p.item];
    ctx.fillStyle = it.color;
    ctx.beginPath(); ctx.roundRect(ix + 31, iy + 27, 56, 48, 8); ctx.fill();
    ctx.fillStyle = '#141a2a';
    ctx.font = '900 28px "Arial Black", Arial, sans-serif';
    ctx.fillText(it.glyph, ix + iw / 2, iy + 52);
    ctx.fillStyle = '#fff';
    ctx.font = '900 12px Arial, sans-serif';
    ctx.fillText(it.label, ix + iw / 2, iy + 89);
  } else {
    ctx.fillStyle = '#3a455c';
    ctx.beginPath(); ctx.roundRect(ix + 31, iy + 27, 56, 48, 8); ctx.fill();
    ctx.fillStyle = '#8296b0';
    ctx.font = '800 12px Arial, sans-serif';
    ctx.fillText('EMPTY', ix + iw / 2, iy + 52);
  }

  // --- Status badges (slow / mute / zoom) ---
  const badges = [
    p.slow > 0 ? `SLOWED ${p.slow.toFixed(1)}s ▼` : '',
    opts.muted ? 'MUTED [M]' : '',
    opts.zoom ? 'ZOOM [Z]' : '',
  ].filter(Boolean);
  if (badges.length) {
    ctx.textAlign = 'right';
    ctx.fillStyle = p.slow > 0 ? '#ff8a3d' : '#ffd24a';
    ctx.font = '800 12px Arial, sans-serif';
    ctx.fillText(badges.join(' · '), W - 34, 210);
  }

  // --- Bottom keybind strip ---
  ctx.fillStyle = 'rgba(9,13,23,0.92)';
  ctx.fillRect(0, 668, W, 52);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 668, W, 3);
  let x = 28;
  const y = 683;
  const binds = [
    ['W/↑', 'GAS'], ['A D', 'STEER'], ['SHIFT', 'DRIFT'], ['SPACE', 'ITEM'],
    ['R', 'RESTART'], ['T', 'CIRCUIT'], ['Z', 'ZOOM'], ['M', 'MUTE'], ['ESC', 'TITLE'],
  ];
  for (const [k, label] of binds) {
    x = keycap(ctx, x, y, k, k.length > 4 ? 54 : (k.length > 2 ? 42 : 28));
    ctx.fillStyle = '#e7eef7';
    ctx.font = '800 13px Arial, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 2, y + 11);
    x += ctx.measureText(label).width + 22;
  }
}
