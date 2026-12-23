// render.js — canvas drawing of the circuits, karts, items, particles and title backdrop.
import { W, H, ITEMS, DRIFT_FULL } from './config.js';
import { DRIFT_TIERS } from './physics.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function polyStroke(ctx, pts, width, color, closed = true) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (closed) ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawBackdrop(ctx, track) {
  const p = track.spec.palette;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, p.bgTop);
  g.addColorStop(1, p.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Ground slab with soft coastal bands.
  ctx.fillStyle = p.ground;
  rr(ctx, 24, 24, W - 48, H - 48, 34); ctx.fill();
  ctx.fillStyle = p.ground2;
  rr(ctx, 42, 42, W - 84, H - 84, 28); ctx.fill();

  ctx.save();
  rr(ctx, 42, 42, W - 84, H - 84, 28); ctx.clip();
  if (track.spec.id === 'cinder') {
    // Sunset ocean along the lower-left coast, warm sand bars.
    ctx.fillStyle = p.water;
    ctx.beginPath();
    ctx.moveTo(42, 590); ctx.bezierCurveTo(250, 560, 410, 660, 660, 678);
    ctx.lineTo(660, 678); ctx.lineTo(42, 678); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = p.waterLight; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(42, 592); ctx.bezierCurveTo(250, 562, 410, 662, 660, 680); ctx.stroke();
    ctx.fillStyle = p.sand;
    ctx.beginPath(); ctx.ellipse(980, 300, 190, 120, -0.3, 0, 6.28); ctx.fill();
    ctx.beginPath(); ctx.ellipse(340, 270, 115, 70, 0.2, 0, 6.28); ctx.fill();
  } else if (track.spec.id === 'tidal') {
    // Lantern lagoon: water pool in the centre and along the top-right.
    ctx.fillStyle = p.water;
    ctx.beginPath(); ctx.ellipse(615, 345, 245, 155, 0.08, 0, 6.28); ctx.fill();
    ctx.strokeStyle = p.waterLight; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = p.sand;
    ctx.beginPath(); ctx.ellipse(300, 430, 130, 70, -0.2, 0, 6.28); ctx.fill();
    ctx.beginPath(); ctx.ellipse(970, 250, 120, 75, 0.3, 0, 6.28); ctx.fill();
  } else {
    // Aurora ridge: midnight lake and glowing violet ridges beneath a sky ribbon.
    ctx.fillStyle = 'rgba(201,140,255,0.14)';
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(42, 120 + k * 34);
      ctx.bezierCurveTo(340, 60 + k * 28, 720, 190 + k * 24, 1238, 92 + k * 30);
      ctx.lineTo(1238, 130 + k * 32);
      ctx.bezierCurveTo(720, 226 + k * 24, 340, 96 + k * 28, 42, 156 + k * 34);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = p.water;
    ctx.beginPath(); ctx.ellipse(620, 350, 210, 130, -0.10, 0, 6.28); ctx.fill();
    ctx.strokeStyle = p.waterLight; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = p.sand;
    ctx.beginPath(); ctx.ellipse(250, 320, 105, 62, 0.2, 0, 6.28); ctx.fill();
    ctx.beginPath(); ctx.ellipse(1000, 490, 120, 70, -0.3, 0, 6.28); ctx.fill();
  }
  // Subtle grid of terrain tiles for a crafted look.
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  for (let x = 60; x < W - 40; x += 48) { ctx.beginPath(); ctx.moveTo(x, 42); ctx.lineTo(x, H - 42); ctx.stroke(); }
  for (let y = 60; y < H - 40; y += 48) { ctx.beginPath(); ctx.moveTo(42, y); ctx.lineTo(W - 42, y); ctx.stroke(); }
  ctx.restore();

  // Decorative frame.
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3;
  rr(ctx, 24, 24, W - 48, H - 48, 34); ctx.stroke();
}

function drawScenery(ctx, track) {
  const p = track.spec.palette;
  for (const s of track.scenery) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    if (s.kind === 0) {
      // Boulder / coral rock.
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(3, 4, s.r, s.r * 0.72, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = p.scenery;
      ctx.beginPath(); ctx.ellipse(0, 0, s.r, s.r * 0.72, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.ellipse(-s.r * 0.25, -s.r * 0.22, s.r * 0.35, s.r * 0.2, 0, 0, 6.28); ctx.fill();
    } else if (s.kind === 1) {
      // Fan palm / reed tuft.
      ctx.fillStyle = track.spec.id === 'cinder' ? '#2f7a5e' : (track.spec.id === 'aurora' ? '#9a6bff' : '#3da88a');
      for (let k = 0; k < 5; k++) {
        ctx.save(); ctx.rotate(k * 1.256);
        ctx.beginPath(); ctx.ellipse(s.r * 0.55, 0, s.r * 0.65, s.r * 0.22, 0, 0, 6.28); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#f4d27a';
      ctx.beginPath(); ctx.arc(0, 0, s.r * 0.22, 0, 6.28); ctx.fill();
    } else {
      // Trackside lantern / marker beacon.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.arc(2, 3, s.r * 0.6, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#f4f1e4';
      ctx.beginPath(); ctx.arc(0, 0, s.r * 0.42, 0, 6.28); ctx.fill();
      ctx.fillStyle = p.accent;
      ctx.beginPath(); ctx.arc(0, 0, s.r * 0.24, 0, 6.28); ctx.fill();
    }
    ctx.restore();
  }
}

function drawTrackSurface(ctx, track) {
  const p = track.spec.palette;
  const pts = track.pts;

  // Shortcut lane, drawn beneath the main asphalt.
  if (track.shortcut) {
    const line = track.shortcut.line;
    polyStroke(ctx, line, track.shortcut.halfWidth * 2 + 8, 'rgba(0,0,0,0.28)', false);
    polyStroke(ctx, line, track.shortcut.halfWidth * 2, track.spec.id === 'cinder' ? '#e3aa6b' : (track.spec.id === 'aurora' ? '#8c75c9' : '#6fb5a1'), false);
    polyStroke(ctx, line, 2.5, 'rgba(255,255,255,0.65)', false);
    ctx.save();
    ctx.setLineDash([9, 9]);
    polyStroke(ctx, line, 3, '#fff6d8', false);
    ctx.restore();
  }

  // Kerb edge: alternating coloured blocks around the whole loop.
  polyStroke(ctx, pts, track.spec.width + 14, 'rgba(0,0,0,0.34)', true);
  polyStroke(ctx, pts, track.spec.width + 10, p.kerbA, true);
  ctx.save();
  ctx.setLineDash([20, 20]);
  polyStroke(ctx, pts, track.spec.width + 10, p.kerbB, true);
  ctx.restore();

  // Road asphalt + crisp white edge + centre dashes.
  polyStroke(ctx, pts, track.spec.width, p.road, true);
  polyStroke(ctx, pts, track.spec.width - 5, 'rgba(255,255,255,0.06)', true);
  ctx.save();
  ctx.setLineDash([16, 22]);
  polyStroke(ctx, pts, 2.5, p.dash, true);
  ctx.restore();

  // Start / finish chequered band.
  const sp = track.pointAt(track.startS);
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.rotate(Math.atan2(sp.ty, sp.tx));
  const hw = track.halfWidth, cols = 2, rows = 10;
  const cw = 8, ch = (hw * 2) / rows;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = (c + r) % 2 ? '#fff8e7' : '#1c1d28';
      ctx.fillRect(-8 + c * cw, -hw + r * ch, cw, ch);
    }
  }
  ctx.fillStyle = p.accent;
  ctx.fillRect(-11, -hw - 4, 3, hw * 2 + 8);
  ctx.restore();
}

function drawBoostPads(ctx, track, time) {
  for (const pad of track.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(Math.atan2(pad.ty, pad.tx));
    ctx.fillStyle = 'rgba(255,210,74,0.22)';
    rr(ctx, -19, -15, 38, 30, 5); ctx.fill();
    const pulse = 0.55 + 0.45 * Math.sin(time * 7 + pad.x * 0.03);
    ctx.fillStyle = `rgba(255,210,74,${pulse.toFixed(2)})`;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(-10 + k * 11, -11);
      ctx.lineTo(2 + k * 11, 0);
      ctx.lineTo(-10 + k * 11, 11);
      ctx.lineTo(-5 + k * 11, 11);
      ctx.lineTo(7 + k * 11, 0);
      ctx.lineTo(-5 + k * 11, -11);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawItemBoxes(ctx, track, time) {
  // Each visible road tile shows the actual pickup it grants: BOOST / SHIELD / SLOW TRAP / SPARK.
  for (const b of track.itemBoxes) {
    if (!b.active) continue;
    const it = ITEMS[b.kind] || ITEMS.TURBO;
    const bob = Math.sin(time * 3.2 + b.phase) * 2.2;
    const pulse = 0.6 + 0.4 * Math.sin(time * 5 + b.phase);
    ctx.save();
    ctx.translate(b.x, b.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    rr(ctx, -13, -10, 26, 26, 6); ctx.fill();
    ctx.fillStyle = it.color;
    ctx.globalAlpha = 0.22 + pulse * 0.18 + (b.flash || 0) * 0.5;
    rr(ctx, -16, -16, 32, 32, 8); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = it.color;
    rr(ctx, -12, -12, 24, 24, 5); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#141a2a';
    ctx.font = '900 15px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(it.glyph, 0, 1);
    ctx.restore();
  }
}

export function drawKart(ctx, kart, time, isPlayer) {
  ctx.save();
  ctx.translate(kart.x, kart.y);

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(2, 4, 15, 10, kart.angle, 0, 6.28); ctx.fill();

  ctx.rotate(kart.angle);

  // Boost flames behind the kart.
  if (kart.boost > 0) {
    const flick = 10 + Math.sin(time * 38 + kart.gridIndex) * 5;
    ctx.fillStyle = '#ff6a2c';
    ctx.beginPath(); ctx.moveTo(-12, -6); ctx.lineTo(-12 - flick, 0); ctx.lineTo(-12, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff2a8';
    ctx.beginPath(); ctx.moveTo(-12, -3); ctx.lineTo(-12 - flick * 0.62, 0); ctx.lineTo(-12, 3); ctx.closePath(); ctx.fill();
  }

  // Wheels.
  ctx.fillStyle = '#151722';
  rr(ctx, -12, -12, 9, 5, 2); ctx.fill();
  rr(ctx, -12, 7, 9, 5, 2); ctx.fill();
  rr(ctx, 4, -13, 9, 5, 2); ctx.fill();
  rr(ctx, 4, 8, 9, 5, 2); ctx.fill();

  // Body shell.
  ctx.fillStyle = kart.color;
  rr(ctx, -14, -9, 28, 18, 6); ctx.fill();
  ctx.strokeStyle = isPlayer ? '#fff8d6' : 'rgba(0,0,0,0.5)';
  ctx.lineWidth = isPlayer ? 2 : 1.5;
  ctx.stroke();

  // Nose stripe and rear wing.
  ctx.fillStyle = kart.accent;
  rr(ctx, 1, -3.5, 11, 7, 3); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, -15, -10, 4, 20, 2); ctx.fill();

  // Cockpit + driver helmet.
  ctx.fillStyle = '#1b2030';
  ctx.beginPath(); ctx.ellipse(-2, 0, 6, 5.5, 0, 0, 6.28); ctx.fill();
  ctx.fillStyle = isPlayer ? '#fff8e7' : kart.accent;
  ctx.beginPath(); ctx.arc(-2, 0, 3.3, 0, 6.28); ctx.fill();

  ctx.restore();

  // Shield bubble.
  if (kart.shield > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(93,230,255,0.9)';
    ctx.fillStyle = 'rgba(93,230,255,0.14)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 21, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Player marker + tier badge for rivals (readable at thumbnail scale).
  if (isPlayer) {
    ctx.save();
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 20 + Math.sin(time * 5) * 1.5, 0, 6.28); ctx.stroke();
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.moveTo(kart.x, kart.y - 30);
    ctx.lineTo(kart.x - 6, kart.y - 39);
    ctx.lineTo(kart.x + 6, kart.y - 39);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = 'rgba(12,17,28,0.72)';
    rr(ctx, kart.x - 16, kart.y - 31, 32, 12, 4); ctx.fill();
    ctx.fillStyle = kart.color;
    ctx.font = '900 9px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const roleTag = { CHASE: 'CHS', BLOCK: 'BLK', ITEM: 'ITM' }[kart.role] || kart.rankTier;
    ctx.fillText(roleTag, kart.x, kart.y - 25);
    ctx.restore();
  }

  // Drift charge ring around player.
  if (isPlayer && kart.charge > 0.05) {
    const tier = DRIFT_TIERS[kart.tier];
    ctx.save();
    ctx.strokeStyle = tier.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(kart.x, kart.y, 25, -Math.PI / 2, -Math.PI / 2 + Math.min(1, kart.charge / DRIFT_FULL) * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, particles) {
  for (const q of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, q.life / q.maxLife));
    ctx.fillStyle = q.color;
    ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.28); ctx.fill();
    ctx.restore();
  }
}

function drawProjectilesAndSlicks(ctx, world, time) {
  for (const s of world.slicks) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,138,61,0.52)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 19, 13, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = '#ffd0a8'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fff3e2';
    ctx.font = '900 13px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('▼', s.x, s.y + 1);
    ctx.restore();
  }
  for (const p of world.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = 'rgba(255,93,122,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, 13 + Math.sin(time * 25) * 2, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#fff0f3';
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, -5); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawFloaters(ctx, floaters) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life / f.maxLife));
    ctx.font = `900 ${f.size}px "Arial Black", Arial, sans-serif`;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,14,24,0.8)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
}

function drawCountdown(ctx, world) {
  if (world.phase !== 'countdown') return;
  const n = Math.ceil(3 - world.countdown);
  const label = n > 0 ? String(n) : 'GO!';
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 96px "Arial Black", Arial, sans-serif';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,12,22,0.9)';
  ctx.strokeText(label, W / 2, 300);
  ctx.fillStyle = n > 0 ? '#ffd24a' : '#7be3e0';
  ctx.fillText(label, W / 2, 300);
  // Start lights.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < 3 - n ? '#ff5d4a' : '#3a4256';
    ctx.beginPath(); ctx.arc(W / 2 - 36 + i * 36, 232, 11, 0, 6.28); ctx.fill();
  }
  ctx.restore();
}

export function renderWorld(ctx, world, opts = {}) {
  const { track } = world;
  const time = world.raceTime || 0;
  const zoom = opts.zoom || 1;
  const focus = opts.focus || world.player;

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (opts.titleMode) {
    // Frame the whole grid and circuit between the poster headline and the action cards.
    ctx.translate(W / 2, H / 2 + 34);
    ctx.scale(0.86, 0.86);
    ctx.translate(-W / 2, -H / 2);
  } else if (zoom !== 1 && focus) {
    // Clamp the camera so the zoomed frame never shows past the stage edges.
    const halfW = W / (2 * zoom), halfH = H / (2 * zoom);
    const cx = Math.max(halfW, Math.min(W - halfW, focus.x));
    const cy = Math.max(halfH, Math.min(H - halfH, focus.y));
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);
  }

  drawBackdrop(ctx, track);
  drawScenery(ctx, track);
  drawTrackSurface(ctx, track);
  drawBoostPads(ctx, track, time);
  drawItemBoxes(ctx, track, time);
  drawProjectilesAndSlicks(ctx, world, time);
  drawParticles(ctx, world.particles);

  // Draw rivals then player on top.
  for (const k of world.karts) if (!k.isPlayer) drawKart(ctx, k, time, false);
  if (world.player) drawKart(ctx, world.player, time, true);

  drawFloaters(ctx, world.floaters);
  drawCountdown(ctx, world);
  ctx.restore();
}
