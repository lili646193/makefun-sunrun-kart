// HUD: lap/pos/time/best, whole-track minimap, drift gauge, item slot, status badges, keybind strip.
import { W, H, LAPS, KART_COUNT, ITEMS, DRIFT_FULL, DRIFT_MARKS, DRIFT_BOOSTS, clamp } from './config.js';

export function formatTime(sec) {
  if (!sec || !Number.isFinite(sec) || sec < 0) return '--:--.---';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function ordinal(n) {
  return n === 1 ? '1ST' : n === 2 ? '2ND' : n === 3 ? '3RD' : `${n}TH`;
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(16,12,28,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function minimap(ctx, world, ui) {
  const x = W - 286, y = 16, w = 268, h = 180;
  panel(ctx, x, y, w, h, 0.80);
  const b = world.track.bbox;
  const pad = 56;
  const scale = Math.min((w - 24) / (b.w + pad * 2), (h - 38) / (b.h + pad * 2));
  const cx = x + w / 2, cy = y + 24 + (h - 32) / 2;
  const map = (wx, wy) => [cx + (wx - b.cx) * scale, cy + (wy - b.cy) * scale];

  ctx.font = 'bold 11px ui-monospace, monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.textAlign = 'left';
  ctx.fillText(`CIRCUIT MAP · ${world.track.cfg.name}`, x + 12, y + 18);

  const drawLine = (samples, closed, width, color, dash = null) => {
    ctx.save();
    ctx.beginPath();
    samples.forEach((p, i) => {
      const [mx, my] = map(p.x, p.y);
      if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
    });
    if (closed) ctx.closePath();
    ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    if (dash) ctx.setLineDash(dash);
    ctx.stroke();
    ctx.restore();
  };
  drawLine(world.track.shortcut.samples, false, 3, world.track.cfg.palette.sand, [4, 4]);
  drawLine(world.track.main.samples, true, 6, 'rgba(255,255,255,0.22)');
  drawLine(world.track.main.samples, true, 3.5, world.track.cfg.palette.roadEdge);
  const [sx, sy] = map(world.track.pointAt(world.track.startS).x, world.track.pointAt(world.track.startS).y);
  ctx.fillStyle = '#ffd24a'; ctx.fillRect(sx - 3, sy - 3, 6, 6);

  for (const k of world.karts) {
    const [kx, ky] = map(k.x, k.y);
    ctx.beginPath(); ctx.arc(kx, ky, k.isPlayer ? 5.2 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = k.color; ctx.fill();
    if (k.isPlayer) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
    }
  }
}

export function drawHud(ctx, world, ui) {
  const p = world.track.cfg.palette;
  const player = ui.player || world.karts[0];
  if (!player) return;

  // Top-left telemetry panel.
  panel(ctx, 18, 16, 258, 132);
  ctx.fillStyle = p.accent;
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(world.track.cfg.name, 32, 36);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.textAlign = 'right';
  ctx.fillText(`${LAPS} LAPS · ${KART_COUNT} KARTS`, 262, 36);
  ctx.textAlign = 'left';

  const rows = [
    ['LAP', `${Math.min(player.lap, LAPS)} / ${LAPS}`],
    ['POS', ordinal(player.place)],
    ['TIME', formatTime(Math.max(0, world.time - player.lapStart))],
    ['BEST', formatTime(player.bestLap)],
  ];
  rows.forEach(([label, val], i) => {
    const y = 62 + i * 22;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillText(label, 32, y);
    ctx.fillStyle = i === 1 ? '#ffd24a' : '#fff8ea';
    ctx.font = 'bold 14px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(val, 262, y);
    ctx.textAlign = 'left';
  });

  minimap(ctx, world, ui);

  // Status badges.
  let bx = 290;
  const badge = (text, color) => {
    ctx.font = 'bold 11px ui-monospace, monospace';
    const w = ctx.measureText(text).width + 18;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(bx, 18, w, 22, 6); ctx.fill();
    ctx.fillStyle = '#160f22';
    ctx.textAlign = 'center';
    ctx.fillText(text, bx + w / 2, 33);
    ctx.textAlign = 'left';
    bx += w + 8;
  };
  if (player.slow > 0) badge(`SLOWED ${player.slow.toFixed(1)}s`, '#ff8a3d');
  if (player.shield > 0) badge(`SHIELD ${player.shield.toFixed(1)}s`, '#5de6ff');
  if (ui.muted) badge('MUTED', '#ff5d7a');
  if ((ui.cameraZoom || 1) > 1) badge('ZOOM', '#c98cff');
  if (player.boost > 0) badge(`BOOST ${player.boost.toFixed(1)}s`, '#ffd24a');

  // Drift charge gauge.
  const gx = 18, gy = H - 126, gw = 268, gh = 78;
  panel(ctx, gx, gy, gw, gh);
  ctx.font = 'bold 11px ui-monospace, monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('DRIFT CHARGE', gx + 12, gy + 20);
  const tier = player.driftTier;
  const label = tier > 0 ? `${DRIFT_BOOSTS[tier].label} READY` : (player.drifting ? 'CHARGING…' : 'HOLD SHIFT + STEER');
  ctx.fillStyle = TIER_COLOR(tier);
  ctx.textAlign = 'right';
  ctx.fillText(player.boost > 0 ? `BOOST ${player.boost.toFixed(2)}s` : label, gx + gw - 12, gy + 20);
  ctx.textAlign = 'left';
  const barX = gx + 12, barY = gy + 34, barW = gw - 24, barH = 16;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.roundRect(barX, barY, barW, barH, 5); ctx.fill();
  const frac = clamp(player.driftCharge / DRIFT_FULL, 0, 1);
  if (frac > 0) {
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, '#ffd24a'); grad.addColorStop(0.62, '#ff8a3d'); grad.addColorStop(1, '#ff5d7a');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(barX, barY, Math.max(4, barW * frac), barH, 5); ctx.fill();
  }
  [DRIFT_MARKS[0], DRIFT_MARKS[1], DRIFT_FULL].forEach((mark, i) => {
    const mx = barX + (mark / DRIFT_FULL) * barW;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(mx, barY - 3); ctx.lineTo(mx, barY + barH + 3); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = 'bold 9px ui-monospace, monospace';
    ctx.textAlign = i === 2 ? 'right' : 'center';
    ctx.fillText(['MINI', 'SUPER', 'ULTRA'][i], i === 2 ? mx : mx, gy + 66);
    ctx.textAlign = 'left';
  });

  // Item slot.
  const ix = W / 2 - 86, iy = H - 96, iw = 172, ih = 68;
  panel(ctx, ix, iy, iw, ih, 0.86);
  const flash = world.itemFlash || 0;
  if (flash > 0) {
    ctx.strokeStyle = `rgba(255,255,255,${clamp(flash, 0, 1)})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(ix, iy, iw, ih, 12); ctx.stroke();
  }
  const item = player.item ? ITEMS[player.item] : null;
  ctx.textAlign = 'center';
  if (item) {
    ctx.shadowColor = item.color; ctx.shadowBlur = 14;
    ctx.fillStyle = item.color;
    ctx.font = 'bold 30px ui-monospace, monospace';
    ctx.fillText(item.glyph, ix + 36, iy + 43);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff8ea';
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(item.label, ix + 66, iy + 33);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillText('SPACE TO USE', ix + 66, iy + 50);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillText('NO ITEM', ix + iw / 2, iy + 32);
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillText('HIT A COLOURED TILE', ix + iw / 2, iy + 50);
  }
  ctx.textAlign = 'left';

  // Bottom persistent keybind strip.
  ctx.fillStyle = 'rgba(12,9,22,0.84)';
  ctx.fillRect(0, H - 30, W, 30);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.moveTo(0, H - 30); ctx.lineTo(W, H - 30); ctx.stroke();
  const keys = [
    ['W/↑', 'GAS'], ['A D', 'STEER'], ['SHIFT', 'DRIFT'], ['SPACE', 'ITEM'],
    ['R', 'RESTART'], ['T', 'CIRCUIT'], ['Z', 'ZOOM'], ['M', 'MUTE'], ['ESC', 'TITLE'],
  ];
  ctx.font = 'bold 11px ui-monospace, monospace';
  let cx = 18;
  for (const [key, act] of keys) {
    const kw = ctx.measureText(key).width + 12;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(cx, H - 24, kw, 18, 4); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.fillText(key, cx + 6, H - 11);
    cx += kw + 6;
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillText(act, cx, H - 11);
    cx += ctx.measureText(act).width + 20;
  }
}

function TIER_COLOR(tier) {
  return tier === 3 ? '#ff5d7a' : tier === 2 ? '#ff8a3d' : tier === 1 ? '#ffd24a' : 'rgba(255,255,255,0.65)';
}
