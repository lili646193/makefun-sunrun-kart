// Closed Catmull-Rom spline resampling, arc-length projection, shortcuts, pads, tile rows, scenery, grid.
import { TRACKS, GRID_ORDER, TILE_PATTERNS, TILE_LATS, W, H, clamp, wrap01 } from './config.js';

const SAMPLE_STEP = 8;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

function buildSpline(pts, closed) {
  const dense = [];
  const n = pts.length;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[closed ? (i + 1) % n : i + 1];
    const p3 = pts[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
    const steps = 28;
    for (let k = 0; k < steps; k++) dense.push(catmull(p0, p1, p2, p3, k / steps));
  }
  if (!closed) dense.push({ x: pts[n - 1][0], y: pts[n - 1][1] });
  const cum = [0];
  for (let i = 1; i < dense.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y));
  }
  const total = cum[cum.length - 1];
  const count = Math.max(8, Math.round(total / SAMPLE_STEP));
  const samples = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const s = (i / count) * total;
    while (j < cum.length - 2 && cum[j + 1] < s) j++;
    const seg = cum[j + 1] - cum[j] || 1;
    const t = clamp((s - cum[j]) / seg, 0, 1);
    samples.push({ x: dense[j].x + (dense[j + 1].x - dense[j].x) * t, y: dense[j].y + (dense[j + 1].y - dense[j].y) * t, s, f: i / count });
  }
  for (let i = 0; i < count; i++) {
    const prev = samples[closed ? (i - 1 + count) % count : Math.max(0, i - 1)];
    const next = samples[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / d;
    samples[i].ty = dy / d;
    samples[i].nx = -dy / d;
    samples[i].ny = dx / d;
  }
  for (let i = 0; i < count; i++) {
    const a = samples[closed ? (i - 1 + count) % count : Math.max(0, i - 1)];
    const b = samples[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
    const dot = clamp(a.tx * b.tx + a.ty * b.ty, -1, 1);
    const cross = a.tx * b.ty - a.ty * b.tx;
    samples[i].curv = Math.atan2(cross, dot) / (2 * SAMPLE_STEP);
  }
  return { samples, length: total, closed };
}

function makePath(spline) {
  const { samples, length, closed } = spline;
  const count = samples.length;
  function pointAt(s) {
    if (closed) s = ((s % length) + length) % length;
    else s = clamp(s, 0, length);
    const u = (s / length) * count;
    const i = Math.min(count - 1, Math.floor(u));
    const k = u - i;
    const a = samples[i];
    const b = samples[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
    const tx = a.tx + (b.tx - a.tx) * k;
    const ty = a.ty + (b.ty - a.ty) * k;
    const d = Math.hypot(tx, ty) || 1;
    return {
      x: a.x + (b.x - a.x) * k,
      y: a.y + (b.y - a.y) * k,
      s, f: s / length,
      tx: tx / d, ty: ty / d,
      nx: -ty / d, ny: tx / d,
      curv: a.curv + (b.curv - a.curv) * k,
    };
  }
  function project(x, y, hint) {
    let best = -1;
    let bestD = Infinity;
    let lo = 0;
    let hi = count - 1;
    if (typeof hint === 'number' && Number.isFinite(hint)) {
      const hiIdx = closed ? Math.floor((hint / length) * count) : clamp(Math.round(hint), 0, count - 1);
      const radius = closed ? 36 : 60;
      for (let d = -radius; d <= radius; d++) {
        const i = closed ? ((hiIdx + d) % count + count) % count : hiIdx + d;
        if (i < 0 || i >= count) continue;
        const dx = x - samples[i].x, dy = y - samples[i].y;
        const dist = dx * dx + dy * dy;
        if (dist < bestD) { bestD = dist; best = i; }
      }
    }
    if (best < 0) {
      for (let i = 0; i < count; i++) {
        const dx = x - samples[i].x, dy = y - samples[i].y;
        const dist = dx * dx + dy * dy;
        if (dist < bestD) { bestD = dist; best = i; }
      }
    }
    const a = samples[best];
    const b = samples[closed ? (best + 1) % count : Math.min(count - 1, best + 1)];
    const vx = b.x - a.x, vy = b.y - a.y;
    const segLen2 = vx * vx + vy * vy || 1;
    const t = clamp(((x - a.x) * vx + (y - a.y) * vy) / segLen2, 0, 1);
    const px = a.x + vx * t, py = a.y + vy * t;
    const tx = a.tx + (b.tx - a.tx) * t, ty = a.ty + (b.ty - a.ty) * t;
    const td = Math.hypot(tx, ty) || 1;
    const nx = -ty / td, ny = tx / td;
    const s = (a.s + Math.sqrt(segLen2) * t) % length;
    return {
      x: px, y: py, s, f: s / length, idx: best,
      tx: tx / td, ty: ty / td, nx, ny,
      lat: (x - px) * nx + (y - py) * ny,
      curv: a.curv,
      dist: Math.hypot(x - px, y - py),
    };
  }
  return { samples, length, closed, pointAt, project };
}

function forwardGap(a, b, len) {
  return ((b - a) % len + len) % len;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function buildTrack(id) {
  const cfg = TRACKS[id];
  if (!cfg) throw new Error(`unknown track: ${id}`);
  const main = makePath(buildSpline(cfg.points, true));
  const L = main.length;
  const startS = wrap01(cfg.startFrac) * L;

  const sc = cfg.shortcut;
  const pFrom = main.pointAt(wrap01(sc.from) * L);
  const pTo = main.pointAt(wrap01(sc.to) * L);
  const virtualSpan = forwardGap(pFrom.s, pTo.s, L);
  const scPts = [[pFrom.x, pFrom.y], ...sc.via, [pTo.x, pTo.y]];
  const shortcut = makePath(buildSpline(scPts, false));
  shortcut.name = sc.name;
  shortcut.width = sc.width;
  shortcut.startS = pFrom.s;
  shortcut.endS = pTo.s;
  shortcut.fromFrac = wrap01(sc.from);
  shortcut.toFrac = wrap01(sc.to);
  shortcut.virtualSpan = virtualSpan;

  // Shortcut-side direction relative to main track at entry (for player entry detection).
  const scMid = shortcut.pointAt(Math.min(60, shortcut.length * 0.3));
  const entryProj = main.project(scMid.x, scMid.y, pFrom.s);
  shortcut.entrySide = Math.sign(entryProj.lat) || 1;
  shortcut.exit = shortcut.pointAt(shortcut.length);
  shortcut.entry = shortcut.pointAt(0);

  const boostPads = cfg.boostPads.map((pad, i) => {
    let p;
    if (pad.shortcut) {
      const frac = wrap01(pad.frac);
      const gap = forwardGap(shortcut.fromFrac, frac, 1);
      const u = shortcut.virtualSpan > 0 ? clamp(gap / shortcut.virtualSpan, 0, 1) : 0;
      p = shortcut.pointAt(u * shortcut.length);
      p.x += p.nx * pad.line;
      p.y += p.ny * pad.line;
    } else {
      p = main.pointAt(wrap01(pad.frac) * L);
      p.x += p.nx * pad.line;
      p.y += p.ny * pad.line;
    }
    return {
      id: i, s: pad.frac * L, frac: wrap01(pad.frac), line: pad.line,
      shortcut: !!pad.shortcut, x: p.x, y: p.y, tx: p.tx, ty: p.ty, nx: p.nx, ny: p.ny,
    };
  });

  const itemBoxes = [];
  cfg.itemRows.forEach((rowFrac, row) => {
    const s = wrap01(rowFrac) * L;
    const p = main.pointAt(s);
    TILE_LATS.forEach((lat, lane) => {
      itemBoxes.push({
        kind: TILE_PATTERNS[row % TILE_PATTERNS.length][lane],
        row, lane, s, lat, f: wrap01(rowFrac),
        x: p.x + p.nx * lat, y: p.y + p.ny * lat,
        active: true, respawn: 0, flash: 0, phase: (row * 3 + lane) * 0.72,
      });
    });
  });

  // Deterministic roadside scenery placed outside the road and shortcut.
  const rng = mulberry32(hashString(id));
  const scenery = [];
  const kinds = id === 'cinder' ? ['rock', 'cactus', 'palm', 'cliff']
    : id === 'tidal' ? ['lantern', 'lotus', 'palm', 'reed']
    : ['pine', 'crystal', 'crag', 'lantern'];
  for (let i = 0; i < 150; i++) {
    const s = rng() * L;
    const side = rng() < 0.5 ? -1 : 1;
    const off = cfg.width * 0.5 + 30 + rng() * 135;
    const p = main.pointAt(s);
    const x = p.x + p.nx * off * side;
    const y = p.y + p.ny * off * side;
    if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
    const scProj = shortcut.project(x, y);
    if (scProj.dist < shortcut.width * 0.5 + 22) continue;
    scenery.push({
      x, y, kind: kinds[Math.floor(rng() * kinds.length)],
      size: 0.7 + rng() * 0.8, seed: rng(), depth: rng(),
    });
  }
  scenery.sort((a, b) => a.y - b.y);

  // 2 columns x 5 rows behind the start line; slot 6 is the player (P7).
  const gridGap = Math.min(36, (startS - 18) / 5.2);
  const grid = GRID_ORDER.map((_, slot) => {
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const s = startS - 22 - row * gridGap - (col === 1 ? 8 : 0);
    const p = main.pointAt(s);
    const lat = col === 0 ? -14 : 14;
    return {
      slot, row, col, s, lat,
      x: p.x + p.nx * lat, y: p.y + p.ny * lat,
      angle: Math.atan2(p.ty, p.tx),
    };
  });

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of main.samples) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const bbox = { minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };

  return {
    id, cfg, main, L, startS, shortcut, boostPads, itemBoxes, scenery, grid, bbox,
    pointAt: (s) => main.pointAt(s),
    project: (x, y, hint) => main.project(x, y, hint),
    forwardGap: (a, b) => forwardGap(a, b, L),
    wrapS: (s) => ((s % L) + L) % L,
  };
}

export function loadTracks() {
  const map = {};
  for (const id of ['cinder', 'tidal', 'aurora']) map[id] = buildTrack(id);
  return map;
}
