// World rendering: three distinct backdrops, scenery, track surface, pads, visible tile boxes, karts, FX.
import { W, H, ITEMS, clamp } from './config.js';

const TIER_COLORS = ['#ffffff', '#ffd24a', '#ff8a3d', '#ff5d7a'];

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function strokePath(ctx, samples, closed, width, color, dash = null) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
  if (closed) ctx.closePath();
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  if (dash) ctx.setLineDash(dash);
  ctx.stroke();
  ctx.restore();
}

export function drawBackdrop(ctx, world) {
  const p = world.track.cfg.palette;
  const id = world.track.id;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, p.bgTop);
  g.addColorStop(1, p.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (id === 'cinder') {
    // Sunset cliffs, sea and warm dune bands.
    const sun = ctx.createRadialGradient(1010, 118, 12, 1010, 118, 230);
    sun.addColorStop(0, 'rgba(255,226,142,0.95)');
    sun.addColorStop(0.3, 'rgba(255,170,90,0.45)');
    sun.addColorStop(1, 'rgba(255,140,70,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(740, -80, 540, 420);
    ctx.fillStyle = '#ffd88a';
    ctx.beginPath(); ctx.arc(1010, 118, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.water;
    ctx.beginPath(); ctx.moveTo(0, 560); ctx.quadraticCurveTo(360, 520, 680, 585); ctx.quadraticCurveTo(980, 640, 1280, 555); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.fill();
    ctx.fillStyle = p.waterLight;
    for (let i = 0; i < 18; i++) {
      const x = 40 + ((i * 137) % 1180), y = 590 + ((i * 61) % 110);
      ctx.fillRect(x, y, 44 + (i % 3) * 18, 3);
    }
    ctx.fillStyle = p.ground;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = p.ground2;
    ctx.beginPath(); ctx.moveTo(0, 120); ctx.quadraticCurveTo(300, 40, 620, 130); ctx.quadraticCurveTo(920, 210, 1280, 110); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = p.sand;
    ctx.beginPath(); ctx.moveTo(0, 330); ctx.quadraticCurveTo(340, 260, 700, 380); ctx.quadraticCurveTo(1020, 480, 1280, 330); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.scenery;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 220); ctx.lineTo(90, 145); ctx.lineTo(190, 200); ctx.lineTo(290, 105); ctx.lineTo(400, 175); ctx.lineTo(470, 0); ctx.closePath(); ctx.fill();
  } else if (id === 'tidal') {
    // Teal lagoon, sandbars and garden terraces.
    ctx.fillStyle = p.ground;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = p.water;
    ctx.beginPath();
    ctx.ellipse(640, 360, 620, 300, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.waterLight;
    ctx.beginPath();
    ctx.ellipse(640, 360, 520, 235, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.ground2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1280, 0); ctx.lineTo(1280, 160); ctx.quadraticCurveTo(900, 250, 620, 180); ctx.quadraticCurveTo(280, 100, 0, 210); ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.sand;
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.ellipse(340, 610, 340, 130, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(1060, 190, 230, 90, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(180,255,240,0.20)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 22; i++) {
      const x = 80 + ((i * 173) % 1120), y = 120 + ((i * 89) % 500);
      ctx.beginPath(); ctx.arc(x, y, 14 + (i % 4) * 8, 0.2, 2.6); ctx.stroke();
    }
  } else {
    // Violet highlands, aurora ribbons and starfield.
    ctx.fillStyle = p.ground;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.globalAlpha = 0.20 - i * 0.03;
      ctx.fillStyle = i % 2 ? '#7be3e0' : '#c565ff';
      ctx.beginPath();
      for (let x = 0; x <= W; x += 24) {
        const y = 70 + i * 58 + Math.sin(x * 0.008 + i * 1.3) * 42 + Math.cos(x * 0.019 + i) * 14;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = W; x >= 0; x -= 24) {
        const y = 125 + i * 58 + Math.sin(x * 0.008 + i * 1.3) * 42;
        ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 70; i++) {
      const x = (i * 197 + 31) % W, y = (i * 113 + 17) % 260;
      ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    ctx.fillStyle = p.scenery;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, 250); ctx.lineTo(140, 140); ctx.lineTo(270, 235); ctx.lineTo(410, 110); ctx.lineTo(580, 220); ctx.lineTo(760, 120); ctx.lineTo(940, 230); ctx.lineTo(1130, 150); ctx.lineTo(1280, 235); ctx.lineTo(1280, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.ground2;
    ctx.globalAlpha = 0.65;
    ctx.beginPath(); ctx.ellipse(640, 360, 590, 290, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.water;
    ctx.beginPath(); ctx.ellipse(640, 380, 400, 170, 0.08, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawScenery(ctx, world) {
  const p = world.track.cfg.palette;
  for (const s of world.track.scenery) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(s.size, s.size);
    if (s.kind === 'palm') {
      ctx.fillStyle = '#6d4838';
      ctx.fillRect(-3, -26, 6, 28);
      ctx.fillStyle = '#2f8a6b';
      for (let k = 0; k < 5; k++) {
        ctx.save(); ctx.rotate(-1.2 + k * 0.6);
        ctx.beginPath(); ctx.ellipse(0, -28, 18, 5, 0.25, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else if (s.kind === 'cactus') {
      ctx.fillStyle = '#3d8a5b';
      roundedRect(ctx, -5, -30, 10, 32, 5); ctx.fill();
      roundedRect(ctx, -15, -20, 11, 6, 3); ctx.fill();
      roundedRect(ctx, -15, -27, 6, 12, 3); ctx.fill();
      roundedRect(ctx, 4, -16, 11, 6, 3); ctx.fill();
      roundedRect(ctx, 9, -24, 6, 12, 3); ctx.fill();
    } else if (s.kind === 'rock' || s.kind === 'crag') {
      ctx.fillStyle = p.scenery;
      ctx.beginPath(); ctx.moveTo(-18, 4); ctx.lineTo(-10, -18); ctx.lineTo(6, -22); ctx.lineTo(18, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.moveTo(-10, -18); ctx.lineTo(6, -22); ctx.lineTo(0, 4); ctx.lineTo(-18, 4); ctx.closePath(); ctx.fill();
    } else if (s.kind === 'cliff') {
      ctx.fillStyle = p.scenery;
      ctx.beginPath(); ctx.moveTo(-24, 10); ctx.lineTo(-14, -34); ctx.lineTo(10, -40); ctx.lineTo(24, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = p.sand;
      ctx.beginPath(); ctx.moveTo(-14, -34); ctx.lineTo(10, -40); ctx.lineTo(4, -28); ctx.closePath(); ctx.fill();
    } else if (s.kind === 'lantern') {
      ctx.fillStyle = '#1d3550'; ctx.fillRect(-2, -12, 4, 16);
      const glow = ctx.createRadialGradient(0, -18, 2, 0, -18, 24);
      glow.addColorStop(0, 'rgba(255,222,130,0.75)'); glow.addColorStop(1, 'rgba(255,222,130,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -18, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffda78'; roundedRect(ctx, -7, -25, 14, 14, 4); ctx.fill();
    } else if (s.kind === 'lotus' || s.kind === 'reed') {
      ctx.fillStyle = '#2e8b73';
      ctx.beginPath(); ctx.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb3c6';
      ctx.beginPath(); ctx.arc(0, -4, 6, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'pine') {
      ctx.fillStyle = '#1a2b4d';
      ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(15, -12); ctx.lineTo(7, -12); ctx.lineTo(19, 6); ctx.lineTo(-19, 6); ctx.lineTo(-7, -12); ctx.lineTo(-15, -12); ctx.closePath(); ctx.fill();
    } else if (s.kind === 'crystal') {
      ctx.fillStyle = '#a06bff';
      ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(10, -12); ctx.lineTo(4, 6); ctx.lineTo(-10, 4); ctx.lineTo(-13, -16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(-13, -16); ctx.lineTo(-2, 2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

export function drawTrackSurface(ctx, world) {
  const track = world.track;
  const p = track.cfg.palette;
  const width = track.cfg.width;
  const s = track.main.samples;
  const sc = track.shortcut;

  // Shortcut surface first so the main road joins cleanly on top.
  strokePath(ctx, sc.samples, false, sc.width + 14, 'rgba(0,0,0,0.16)');
  strokePath(ctx, sc.samples, false, sc.width + 8, p.sand);
  strokePath(ctx, sc.samples, false, sc.width, p.road);
  strokePath(ctx, sc.samples, false, sc.width - 12, 'rgba(255,255,255,0.12)', [10, 14]);
  ctx.save();
  ctx.font = 'bold 11px ui-monospace, monospace';
  ctx.fillStyle = p.roadEdge;
  ctx.textAlign = 'center';
  const mid = sc.pointAt(sc.length * 0.5);
  ctx.fillText(sc.name, mid.x, mid.y - sc.width * 0.5 - 8);
  ctx.restore();

  // Road drop shadow.
  ctx.save(); ctx.translate(0, 8);
  strokePath(ctx, s, true, width + 22, 'rgba(8,6,20,0.30)');
  ctx.restore();
  strokePath(ctx, s, true, width + 14, p.roadEdge);
  // Alternating kerb blocks.
  const n = s.length;
  const step = 3;
  for (let i = 0; i < n; i += step) {
    const a = s[i], b = s[(i + step) % n];
    if ((i / step) % 2 === 0) strokePath(ctx, [a, b], false, width + 12, p.kerbA);
    else strokePath(ctx, [a, b], false, width + 12, p.kerbB);
  }
  strokePath(ctx, s, true, width, p.road);
  strokePath(ctx, s, true, 3, p.dash, [16, 20]);

  // Start/finish checkerboard across the road.
  const start = track.pointAt(track.startS);
  const cols = 6, rows = 2;
  const cell = (width - 4) / rows;
  const along = 10 / cols;
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(Math.atan2(start.ty, start.tx));
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#fff8ea' : '#1b1626';
      ctx.fillRect(-10 + c * along, -width * 0.5 + 2 + r * cell, along + 0.5, cell + 0.5);
    }
  }
  ctx.restore();

  // Starting grid boxes.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (const g of track.grid) {
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.angle);
    ctx.strokeRect(-15, -12, 30, 24);
    ctx.restore();
  }
  ctx.restore();
}

export function drawBoostPads(ctx, world) {
  const p = world.track.cfg.palette;
  for (const pad of world.track.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(Math.atan2(pad.ty, pad.tx));
    ctx.fillStyle = 'rgba(255,210,74,0.18)';
    roundedRect(ctx, -22, -13, 44, 26, 6); ctx.fill();
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 12 - 5, -8); ctx.lineTo(k * 12 + 4, 0); ctx.lineTo(k * 12 - 5, 8);
      ctx.strokeStyle = '#fff6cf'; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawItemBoxes(ctx, world, time) {
  for (const box of world.track.itemBoxes) {
    const item = ITEMS[box.kind];
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.5 + box.phase);
    ctx.save();
    ctx.translate(box.x, box.y);
    if (!box.active) {
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-12, -12, 24, 24);
      ctx.restore();
      continue;
    }
    ctx.shadowColor = item.color;
    ctx.shadowBlur = 10 + pulse * 10 + box.flash * 14;
    ctx.fillStyle = item.color;
    ctx.globalAlpha = 0.72 + pulse * 0.22;
    ctx.fillRect(-12, -12, 24, 24);
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(-12, -12, 24, 24);
    ctx.fillStyle = '#1a1224';
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.glyph, 0, 1);
    ctx.restore();
  }
}

export function drawKart(ctx, world, kart, time) {
  const isP = kart.isPlayer;
  ctx.save();
  ctx.translate(kart.x, kart.y);

  // Player halo and direction triangle.
  if (isP) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.strokeStyle = `rgba(255,210,74,${0.45 + pulse * 0.35})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 25 + pulse * 2, 0, Math.PI * 2); ctx.stroke();
  }

  // Drift charge ring.
  if (kart.driftCharge > 0) {
    const tier = kart.driftTier;
    ctx.strokeStyle = TIER_COLORS[tier];
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 29, -Math.PI * 0.5, -Math.PI * 0.5 + (kart.driftCharge / 1.45) * Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.rotate(kart.angle);

  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(2, 6, 21, 13, 0, 0, Math.PI * 2); ctx.fill();

  // Boost flame.
  if (kart.boost > 0) {
    const len = 18 + Math.sin(time * 38 + kart.id) * 6 + kart.boostMult * 8;
    const grad = ctx.createLinearGradient(-16, 0, -16 - len, 0);
    grad.addColorStop(0, '#fff6cf'); grad.addColorStop(0.4, '#ff9e2c'); grad.addColorStop(1, 'rgba(255,93,122,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(-15, -7); ctx.lineTo(-16 - len, 0); ctx.lineTo(-15, 7); ctx.closePath(); ctx.fill();
  }

  // Wheels.
  ctx.fillStyle = '#171522';
  roundedRect(ctx, -14, -15, 11, 6, 2); ctx.fill();
  roundedRect(ctx, -14, 9, 11, 6, 2); ctx.fill();
  roundedRect(ctx, 7, -15, 11, 6, 2); ctx.fill();
  roundedRect(ctx, 7, 9, 11, 6, 2); ctx.fill();

  // Chassis.
  ctx.fillStyle = kart.color;
  roundedRect(ctx, -17, -11, 34, 22, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,28,0.65)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = kart.accent;
  roundedRect(ctx, -6, -8, 14, 16, 4); ctx.fill();
  ctx.fillStyle = '#1c2438';
  roundedRect(ctx, -1, -7, 9, 14, 3); ctx.fill();
  ctx.fillStyle = '#fff7df';
  ctx.beginPath(); ctx.moveTo(17, -6); ctx.lineTo(22, 0); ctx.lineTo(17, 6); ctx.closePath(); ctx.fill();
  if (kart.slow > 0) {
    ctx.fillStyle = 'rgba(255,138,61,0.5)';
    roundedRect(ctx, -17, -11, 34, 22, 7); ctx.fill();
  }
  ctx.restore();

  // Shield bubble.
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(93,230,255,0.9)';
    ctx.fillStyle = 'rgba(93,230,255,0.14)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 26 + Math.sin(time * 6) * 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Role tag for rivals; player triangle marker.
  if (isP) {
    ctx.fillStyle = '#ffd24a';
    ctx.strokeStyle = '#201426'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(-6, -47); ctx.lineTo(6, -47); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.font = 'bold 10px ui-monospace, monospace';
    const label = kart.tag;
    const w = 30;
    ctx.fillStyle = 'rgba(18,14,30,0.82)';
    roundedRect(ctx, -w / 2, -44, w, 15, 4); ctx.fill();
    ctx.strokeStyle = kart.color; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = kart.accent;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -36);
  }
  ctx.restore();
}

export function drawProjectilesAndSlicks(ctx, world, time) {
  for (const slick of world.slicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    const pulse = 0.5 + 0.5 * Math.sin(time * 6 + slick.id);
    ctx.fillStyle = `rgba(255,138,61,${0.25 + pulse * 0.15})`;
    ctx.beginPath(); ctx.ellipse(0, 0, 22 + pulse * 3, 14 + pulse * 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8a3d';
    ctx.strokeStyle = '#fff1dc'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a1220'; ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('▼', 0, 1);
    ctx.restore();
  }
  for (const bolt of world.projectiles) {
    ctx.save();
    ctx.translate(bolt.x, bolt.y);
    ctx.rotate(bolt.angle);
    ctx.shadowColor = '#ff5d7a'; ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(255,93,122,0.35)';
    ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(10, 0); ctx.lineTo(-26, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5d7a';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.rotate(-bolt.angle);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⚡', 0, 1);
    ctx.restore();
  }
}

export function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.type === 'streak') {
      ctx.strokeStyle = p.color; ctx.lineWidth = p.size * 0.6;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 0.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

export function drawFloaters(ctx, world) {
  for (const f of world.floaters) {
    const a = clamp(f.life / Math.min(0.45, f.maxLife), 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `900 ${f.size || 18}px ui-monospace, SFMono-Regular, monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(18,10,28,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

export function computeCamera(world, ui) {
  const cam = { cx: W / 2, cy: H / 2, zoom: ui.cameraZoom || 1, ax: W / 2, ay: H / 2 };
  if (ui.state === 'title' || ui.state === 'finish') {
    // Fit the entire circuit and its starting grid in the right-hand showcase area.
    const rect = ui.state === 'title'
      ? { x: 535, y: 66, w: 715, h: 590 }
      : { x: 0, y: 0, w: W, h: H };
    const b = world.track.bbox;
    const pad = 110;
    const zoom = Math.min(rect.w / (b.w + pad), rect.h / (b.h + pad));
    cam.zoom = zoom;
    cam.cx = b.cx;
    cam.cy = b.cy;
    cam.ax = rect.x + rect.w / 2;
    cam.ay = rect.y + rect.h / 2;
    return cam;
  }
  const z = cam.zoom;
  const player = ui.player || world.karts[0];
  if (player) {
    cam.cx = clamp(player.x, W / (2 * z), W - W / (2 * z));
    cam.cy = clamp(player.y, H / (2 * z), H - H / (2 * z));
  }
  return cam;
}

export function renderWorld(ctx, world, ui) {
  const cam = computeCamera(world, ui);
  world.camera = cam;
  ctx.clearRect(0, 0, W, H);
  drawBackdrop(ctx, world);
  ctx.save();
  ctx.translate(cam.ax, cam.ay);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.cx, -cam.cy);
  drawScenery(ctx, world);
  drawTrackSurface(ctx, world);
  drawBoostPads(ctx, world);
  drawItemBoxes(ctx, world, world.time);
  drawProjectilesAndSlicks(ctx, world, world.time);
  const order = [...world.karts].sort((a, b) => a.y - b.y);
  for (const kart of order) drawKart(ctx, world, kart, world.time);
  drawParticles(ctx, world);
  drawFloaters(ctx, world);
  ctx.restore();
}

export function drawCountdown(ctx, world, ui) {
  if (ui.state !== 'countdown' || ui.countdownText === '') return;
  const t = ui.countdownPulse || 0;
  const scale = 1 + (1 - clamp(t, 0, 1)) * 0.35;
  ctx.save();
  ctx.translate(W / 2, H / 2 - 40);
  ctx.scale(scale, scale);
  ctx.font = '900 112px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(20,12,30,0.85)';
  ctx.strokeText(ui.countdownText, 0, 0);
  ctx.fillStyle = ui.countdownText === 'GO!' ? '#7be3e0' : '#ffd24a';
  ctx.fillText(ui.countdownText, 0, 0);
  ctx.restore();
}
