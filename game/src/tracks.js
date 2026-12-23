// tracks.js — spline geometry, arc-length projection, shortcuts, boost pads, item rows and grid slots.
import { KART_COUNT, TILE_PATTERNS } from './config.js';

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function sampleClosed(points, perSeg = 36) {
  const n = points.length, raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i];
    const p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    for (let k = 0; k < perSeg; k++) raw.push(catmull(p0, p1, p2, p3, k / perSeg));
  }
  return raw;
}

function sampleOpen(points, perSeg = 28) {
  const ext = [points[0], ...points, points[points.length - 1]];
  const raw = [];
  for (let i = 0; i < ext.length - 3; i++) {
    for (let k = 0; k < perSeg; k++) raw.push(catmull(ext[i], ext[i + 1], ext[i + 2], ext[i + 3], k / perSeg));
  }
  raw.push(points[points.length - 1]);
  return raw;
}

function resample(raw, spacing) {
  const cum = [0];
  for (let i = 1; i < raw.length; i++) {
    const dx = raw[i][0] - raw[i - 1][0], dy = raw[i][1] - raw[i - 1][1];
    cum.push(cum[i - 1] + Math.hypot(dx, dy));
  }
  const length = cum[cum.length - 1];
  const count = Math.max(64, Math.round(length / spacing));
  const step = length / count;
  const out = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const target = i * step;
    while (j < cum.length - 2 && cum[j + 1] < target) j++;
    const span = Math.max(1e-6, cum[j + 1] - cum[j]);
    const a = (target - cum[j]) / span;
    out.push({
      x: raw[j][0] + (raw[j + 1][0] - raw[j][0]) * a,
      y: raw[j][1] + (raw[j + 1][1] - raw[j][1]) * a,
      s: target,
    });
  }
  for (let i = 0; i < count; i++) {
    const prev = out[(i - 1 + count) % count], next = out[(i + 1) % count];
    const tx = next.x - prev.x, ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    out[i].tx = tx / len; out[i].ty = ty / len;
    out[i].nx = -out[i].ty; out[i].ny = out[i].tx;
  }
  return { pts: out, length, count };
}

export function buildTrack(spec) {
  const { pts, length, count } = resample(sampleClosed(spec.points), 4.5);
  const track = {
    spec, pts, length, count, halfWidth: spec.width / 2,
    startS: spec.startFrac * length,
    shortcut: null, boostPads: [], itemBoxes: [], scenery: [],
  };

  function pointAt(s) {
    const wrap = ((s % length) + length) % length;
    const f = wrap / length * count;
    const i = Math.floor(f) % count, a = f - Math.floor(f);
    const p = pts[i], q = pts[(i + 1) % count];
    return {
      x: p.x + (q.x - p.x) * a, y: p.y + (q.y - p.y) * a,
      tx: p.tx + (q.tx - p.tx) * a, ty: p.ty + (q.ty - p.ty) * a,
      nx: p.nx + (q.nx - p.nx) * a, ny: p.ny + (q.ny - p.ny) * a,
      s: wrap, idx: i,
    };
  }
  track.pointAt = pointAt;

  function project(x, y, hint = null) {
    let best = -1, bestD2 = Infinity;
    if (hint === null || hint === undefined) {
      for (let i = 0; i < count; i++) {
        const dx = x - pts[i].x, dy = y - pts[i].y, d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; best = i; }
      }
    } else {
      const span = 90;
      for (let k = -span; k <= span; k++) {
        const i = ((hint + k) % count + count) % count;
        const dx = x - pts[i].x, dy = y - pts[i].y, d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; best = i; }
      }
    }
    const p = pts[best];
    const lat = (x - p.x) * p.nx + (y - p.y) * p.ny;
    return { idx: best, s: p.s, dist: Math.sqrt(bestD2), lat, p };
  }
  track.project = project;

  // Shortcut chord: an optional narrow lane that skips a bend.
  const sc = spec.shortcut;
  if (sc) {
    const from = pointAt(sc.from * length), to = pointAt(sc.to * length);
    const raw = sampleOpen([[from.x, from.y], ...sc.via, [to.x, to.y]]);
    const res = resample(raw, 6);
    const line = res.pts.map((p, i) => {
      const prev = res.pts[Math.max(0, i - 1)], next = res.pts[Math.min(res.pts.length - 1, i + 1)];
      const tx = next.x - prev.x, ty = next.y - prev.y, l = Math.hypot(tx, ty) || 1;
      return { x: p.x, y: p.y, tx: tx / l, ty: ty / l };
    });
    track.shortcut = { name: sc.name, line, halfWidth: sc.width / 2, length: res.length };
  }

  function distToShortcut(x, y) {
    if (!track.shortcut) return Infinity;
    let best = Infinity, closest = null;
    for (const p of track.shortcut.line) {
      const d2 = (x - p.x) ** 2 + (y - p.y) ** 2;
      if (d2 < best) { best = d2; closest = p; }
    }
    return { dist: Math.sqrt(best), p: closest };
  }
  track.distToShortcut = distToShortcut;

  // Boost pads: chevrons that add a surge of speed when crossed.
  for (const pad of spec.boostPads) {
    let p;
    if (pad.shortcut && track.shortcut) {
      const line = track.shortcut.line;
      p = line[Math.floor(line.length * (pad.frac - sc.from + 1) % line.length)] || line[Math.floor(line.length / 2)];
      // Place shortcut pads at the pad's fractional position along the shortcut itself.
      p = line[Math.floor(line.length * 0.72)];
    } else {
      p = pointAt(pad.frac * length);
      const l = pad.line || 0;
      p = { ...p, x: p.x + p.nx * l, y: p.y + p.ny * l };
    }
    track.boostPads.push({ x: p.x, y: p.y, tx: p.tx, ty: p.ty, cooldown: 0 });
  }

  // Visible item tile rows: three labelled pickup tiles across the road at each row.
  // Each lane grants the exact item drawn on it (BOOST / SHIELD / SLOW TRAP / SPARK),
  // so both the player and the rival AI can read the road and pick a lane.
  spec.itemRows.forEach((frac, row) => {
    const c = pointAt(frac * length);
    const pattern = TILE_PATTERNS[row % TILE_PATTERNS.length];
    [-17, 0, 17].forEach((lat, lane) => {
      track.itemBoxes.push({
        x: c.x + c.nx * lat, y: c.y + c.ny * lat,
        s: frac * length, lat, row, lane,
        kind: pattern[lane],
        active: true, respawn: 0, flash: 0,
        phase: (frac * 13 + lat) % 6.28,
      });
    });
  });

  // Deterministic roadside scenery (rocks, palms, lanterns, buoys).
  let seed = spec.id === 'cinder' ? 1337 : (spec.id === 'tidal' ? 7331 : 24680);
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let attempt = 0; attempt < 900 && track.scenery.length < 78; attempt++) {
    const x = 40 + rand() * 1200, y = 42 + rand() * 636;
    const pr = project(x, y);
    if (pr.dist < track.halfWidth + 30) continue;
    if (track.shortcut && distToShortcut(x, y).dist < track.shortcut.halfWidth + 22) continue;
    track.scenery.push({ x, y, r: 6 + rand() * 14, kind: Math.floor(rand() * 3), rot: rand() * 6.28 });
  }

  // Starting grid: 2 columns x 5 rows behind the start/finish stripe.
  track.grid = [];
  for (let i = 0; i < KART_COUNT; i++) {
    const row = Math.floor(i / 2), col = i % 2;
    const p = pointAt(track.startS - 30 - row * 32);
    const lat = col === 0 ? -14 : 14;
    track.grid.push({ x: p.x + p.nx * lat, y: p.y + p.ny * lat, angle: Math.atan2(p.ty, p.tx), s: p.s });
  }

  return track;
}

export function forwardGap(a, b, length) {
  return ((b - a) % length + length) % length;
}
