// Kart creation, grid snap, drift charge, boost/slow/hit, lap counting, soft fence, collisions.
import {
  LAPS, RIVALS, PLAYER_NAME, PLAYER_COLOR, PLAYER_ACCENT, DRIFT_FULL, DRIFT_MARKS,
  DRIFT_BOOSTS, clamp, wrap01,
} from './config.js';

const BASE_SPEED = 440;
const ACCEL = 340;
const BRAKE = 560;
const COAST = 110;

const angleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

function driftTierOf(charge) {
  if (charge >= DRIFT_FULL) return 3;
  if (charge >= DRIFT_MARKS[1]) return 2;
  if (charge >= DRIFT_MARKS[0]) return 1;
  return 0;
}

export function createKart(index, track) {
  // Map gridOrder: slot 6 -> player, all other slots -> RIVALS[slot<6 ? slot : slot-1].
  let gridSlot = 6;
  if (index > 0) {
    const rivalIdx = index - 1;
    gridSlot = rivalIdx < 6 ? rivalIdx : rivalIdx + 1;
  }
  const g = track.grid[gridSlot];
  const src = index === 0
    ? { name: PLAYER_NAME, color: PLAYER_COLOR, accent: PLAYER_ACCENT, tier: 'PLAYER', role: 'PLAYER', tag: 'YOU', pace: 1, line: 0, agg: 0 }
    : RIVALS[index - 1];
  return {
    id: index,
    name: src.name, color: src.color, accent: src.accent,
    isPlayer: index === 0, tier: src.tier, role: src.role, tag: src.tag,
    pace: src.pace, line: src.line, agg: src.agg,
    gridSlot: g.slot,
    x: g.x, y: g.y, angle: g.angle, velAngle: g.angle, speed: 0,
    s: g.s, f: wrap01(g.s / track.L), lat: g.lat, idx: 0,
    onShortcut: false, scProg: 0, virtualS: g.s,
    distance: g.s - track.startS,
    lap: 1, lapStart: 0, lastLap: 0, bestLap: 0, finished: false, finishTime: 0, place: g.slot + 1,
    driftCharge: 0, driftTier: 0, drifting: false, driftDir: 0, wasDrifting: false,
    boost: 0, boostMult: 1, slow: 0, shield: 0, spin: 0, item: null,
    padCooldown: 0, hitCooldown: 0, pickupCooldown: 0,
    aiSC: false, aiSCLap: -1, aiTargetLat: src.line, aiCool: 0, aiUse: 0, aiWander: 0,
    wheelSpin: 0, slip: 0,
  };
}

export function snapKartToTrack(kart, track, s, lat = 0) {
  const p = track.pointAt(s);
  kart.s = track.wrapS(s);
  kart.f = wrap01(kart.s / track.L);
  kart.lat = lat;
  kart.x = p.x + p.nx * lat;
  kart.y = p.y + p.ny * lat;
  kart.angle = Math.atan2(p.ty, p.tx);
  kart.velAngle = kart.angle;
  kart.idx = Math.floor(kart.f * track.main.samples.length);
  kart.onShortcut = false;
  kart.scProg = 0;
  kart.virtualS = kart.s;
}

export function applyBoost(kart, seconds, mult = 1.45) {
  kart.boost = Math.max(kart.boost, seconds);
  kart.boostMult = Math.max(kart.boostMult, mult);
  kart.slow = 0;
}

export function applySlow(kart, seconds) {
  kart.slow = Math.max(kart.slow, seconds);
  kart.boost = 0;
  kart.boostMult = 1;
}

export function applyHit(kart) {
  if (kart.shield > 0) {
    kart.shield = 0;
    return 'shield';
  }
  kart.spin = 1.15;
  kart.speed *= 0.32;
  kart.driftCharge = 0;
  kart.driftTier = 0;
  kart.drifting = false;
  kart.boost = 0;
  return 'hit';
}

export function stepKart(kart, input, track, dt, world, fx = () => {}) {
  const L = track.L;
  const half = track.cfg.width * 0.5;
  kart.padCooldown = Math.max(0, kart.padCooldown - dt);
  kart.hitCooldown = Math.max(0, kart.hitCooldown - dt);
  kart.pickupCooldown = Math.max(0, kart.pickupCooldown - dt);
  if (kart.shield > 0) kart.shield = Math.max(0, kart.shield - dt);
  if (kart.slow > 0) kart.slow = Math.max(0, kart.slow - dt);
  if (kart.boost > 0) {
    kart.boost = Math.max(0, kart.boost - dt);
    if (kart.boost === 0) kart.boostMult = 1;
  }
  if (kart.spin > 0) kart.spin = Math.max(0, kart.spin - dt);

  const gas = kart.finished ? 0 : (input.gas || 0);
  const brake = kart.finished ? 0.35 : (input.brake || 0);
  const steer = kart.finished ? 0 : clamp(input.steer || 0, -1, 1);
  const driftKey = !kart.finished && !!input.drift;

  let maxSpeed = BASE_SPEED * (kart.isPlayer ? 1 : kart.pace);
  if (kart.boost > 0) maxSpeed *= kart.boostMult;
  if (kart.slow > 0) maxSpeed *= 0.56;
  if (kart.spin > 0) maxSpeed *= 0.35;
  if (Math.abs(kart.lat) > half - 5 && !kart.onShortcut) maxSpeed *= 0.62;
  if (kart.onShortcut) maxSpeed *= 0.96;

  if (gas > 0) kart.speed += ACCEL * gas * dt;
  else if (brake > 0) kart.speed -= BRAKE * brake * dt;
  else kart.speed -= COAST * dt;
  if (kart.spin > 0) kart.speed -= 140 * dt;
  kart.speed = clamp(kart.speed, kart.spin > 0 ? -30 : -90, maxSpeed);

  // Steering and 3-tier drift charge.
  const speedFactor = clamp(Math.abs(kart.speed) / 150, 0.2, 1.05);
  const canDrift = driftKey && kart.speed > 170 && kart.spin <= 0;
  if (canDrift) {
    if (!kart.drifting) {
      kart.drifting = true;
      kart.driftDir = steer !== 0 ? Math.sign(steer) : (kart.lat >= 0 ? 1 : -1);
    }
    const dSteer = steer !== 0 ? Math.sign(steer) : kart.driftDir;
    kart.angle += (dSteer * 3.25 + kart.driftDir * 0.42) * speedFactor * dt;
    kart.driftCharge = Math.min(DRIFT_FULL, kart.driftCharge + dt * (0.78 + 0.30 * Math.abs(steer)));
    const nt = driftTierOf(kart.driftCharge);
    if (nt > kart.driftTier) {
      kart.driftTier = nt;
      fx('driftTier', { kart, tier: nt });
    }
  } else {
    if (kart.drifting) {
      if (kart.driftTier > 0) {
        const b = DRIFT_BOOSTS[kart.driftTier];
        applyBoost(kart, b.boost, b.mult);
        fx('driftRelease', { kart, tier: kart.driftTier, label: b.label });
      }
      kart.drifting = false;
      kart.driftCharge = 0;
      kart.driftTier = 0;
      kart.driftDir = 0;
    }
    kart.angle += steer * 2.45 * speedFactor * dt * (kart.speed >= 0 ? 1 : -1);
  }
  if (kart.spin > 0) kart.angle += 9.5 * dt;

  // Velocity heading lags visual heading, producing a visible drift slip angle.
  const lag = kart.drifting ? 1.9 : 6.0;
  kart.velAngle += angleDiff(kart.velAngle, kart.angle) * (1 - Math.exp(-lag * dt));
  kart.slip = angleDiff(kart.velAngle, kart.angle);
  kart.x += Math.cos(kart.velAngle) * kart.speed * dt;
  kart.y += Math.sin(kart.velAngle) * kart.speed * dt;
  kart.wheelSpin += kart.speed * dt * 0.08;

  const prevVirtual = kart.virtualS;
  if (kart.onShortcut) {
    const sc = track.shortcut;
    const sp = sc.project(kart.x, kart.y, kart.scProg);
    kart.scProg = sp.s;
    const scHalf = sc.width * 0.5;
    if (Math.abs(sp.lat) > scHalf + 16) {
      const clamped = clamp(sp.lat, -scHalf - 16, scHalf + 16);
      kart.x = sp.x + sp.nx * clamped;
      kart.y = sp.y + sp.ny * clamped;
      kart.speed = Math.min(kart.speed, 210);
      kart.velAngle += angleDiff(kart.velAngle, Math.atan2(sp.ty, sp.tx)) * 0.25;
    }
    kart.virtualS = sc.startS + clamp(sp.s / sc.length, 0, 1) * sc.virtualSpan;
    if (sp.s >= sc.length - 8 || sp.f > 0.975) {
      kart.onShortcut = false;
      const p = track.pointAt(sc.endS);
      kart.x = p.x; kart.y = p.y;
      kart.s = sc.endS;
      kart.angle = Math.atan2(p.ty, p.tx);
      kart.velAngle = kart.angle;
      kart.lat = 0;
      kart.virtualS = sc.endS;
      fx('shortcutExit', { kart });
    }
  } else {
    const pj = track.project(kart.x, kart.y, kart.s);
    const roadHalf = track.cfg.width * 0.5;
    const fence = roadHalf + 24;
    if (Math.abs(pj.lat) > fence) {
      const clamped = clamp(pj.lat, -fence, fence);
      kart.x = pj.x + pj.nx * clamped;
      kart.y = pj.y + pj.ny * clamped;
      kart.speed = Math.min(kart.speed, 210);
      kart.velAngle += angleDiff(kart.velAngle, Math.atan2(pj.ty, pj.tx)) * 0.25;
      if (kart.isPlayer && Math.abs(pj.lat) > fence + 1) fx('fence', { kart });
    }
    const proj = track.project(kart.x, kart.y, pj.s);
    kart.s = proj.s;
    kart.f = proj.f;
    kart.lat = proj.lat;
    kart.idx = proj.idx;
    kart.virtualS = proj.s;

    // Shortcut entry: near the cut's mouth, heading into the cut.
    const sc = track.shortcut;
    const gapToEntry = track.forwardGap(kart.s, sc.startS);
    const dEntry = Math.hypot(kart.x - sc.entry.x, kart.y - sc.entry.y);
    const wantCut = kart.isPlayer || kart.aiSC;
    if (wantCut && kart.speed > 110 && dEntry < 48 && (gapToEntry < 65 || gapToEntry > L - 45)) {
      const sp = sc.project(kart.x, kart.y);
      if (sp.s < 55 && sp.s > -20) {
        kart.onShortcut = true;
        kart.scProg = Math.max(0, sp.s);
        kart.virtualS = sc.startS + (kart.scProg / sc.length) * sc.virtualSpan;
        fx('shortcutEnter', { kart });
      }
    }
  }

  let delta = track.forwardGap(prevVirtual, kart.virtualS);
  if (delta > L * 0.35) delta = 0; // guard against wrap jitter or backward travel
  kart.distance += delta;
  kart.f = wrap01(kart.virtualS / L);

  // Boost pads.
  if (kart.padCooldown <= 0 && kart.speed > 60) {
    for (const pad of track.boostPads) {
      if (pad.shortcut !== kart.onShortcut) continue;
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 24) {
        applyBoost(kart, 0.85, 1.45);
        kart.padCooldown = 0.65;
        fx('boostPad', { kart, pad });
        break;
      }
    }
  }

  // Lap and finish determination.
  const newLap = Math.max(1, Math.floor(kart.distance / L) + 1);
  if (newLap > kart.lap && !kart.finished) {
    const lapTime = world.time - kart.lapStart;
    kart.lastLap = lapTime;
    if (kart.bestLap === 0 || lapTime < kart.bestLap) kart.bestLap = lapTime;
    kart.lapStart = world.time;
    kart.lap = newLap;
    if (newLap > LAPS) {
      kart.finished = true;
      kart.finishTime = world.time;
      world.finishOrder.push(kart.id);
      kart.place = world.finishOrder.length;
      fx('finish', { kart });
    } else {
      fx('lap', { kart, lap: newLap });
    }
  }
  return kart;
}

export function resolveKartCollisions(karts, track, fx = () => {}) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      if (a.onShortcut !== b.onShortcut) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 30;
      if (d >= min || d < 0.001) continue;
      const nx = dx / d, ny = dy / d;
      const push = (min - d) * 0.5;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const avg = (a.speed + b.speed) * 0.5;
      a.speed = a.speed * 0.85 + avg * 0.15;
      b.speed = b.speed * 0.85 + avg * 0.15;
      if (a.hitCooldown <= 0 && b.hitCooldown <= 0) {
        a.hitCooldown = 0.25; b.hitCooldown = 0.25;
        fx('bump', { a, b });
      }
    }
  }
}
