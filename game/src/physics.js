// physics.js — fixed-step kart dynamics, drift charge, boost surges, spinouts and collisions.
import { STEP, DRIFT_FULL, DRIFT_MARKS } from './config.js';

export const DRIFT_TIERS = [
  { name: '',       color: '#ffffff', boost: 0,    power: 1 },
  { name: 'MINI',   color: '#62d8ff', boost: 0.55, power: 1.30 },
  { name: 'SUPER',  color: '#ffb83c', boost: 1.00, power: 1.46 },
  { name: 'ULTRA',  color: '#ff4df0', boost: 1.55, power: 1.68 },
];

export function createKart(spec, slot, track, gridIndex) {
  return {
    ...spec,
    rankTier: spec.tier,
    slot, gridIndex,
    x: slot.x, y: slot.y, angle: slot.angle,
    vx: 0, vy: 0, speed: 0,
    steer: 0, throttle: 0,
    driftHeld: false, drifting: false, driftDir: 0,
    charge: 0, tier: 0,
    boost: 0, boostPower: 1, padCooldown: 0,
    spin: 0, invuln: 0, shield: 0, slow: 0,
    item: null,
    idx: 0, s: 0, prevS: 0, progress: 0, lap: 1,
    onShortcut: false, offroad: false,
    finished: false, finishTime: null,
    lapStart: 0, bestLap: null, lastLap: null,
    aiPhase: gridIndex * 1.37, aiItemTimer: 1.5 + gridIndex * 0.25,
    wheelPhase: 0,
  };
}

export function snapKartToTrack(kart, track) {
  const pr = track.project(kart.x, kart.y);
  kart.idx = pr.idx;
  kart.s = pr.s;
  kart.prevS = pr.s;
  let d = pr.s - track.startS;
  if (d > track.length / 2) d -= track.length;
  if (d < -track.length / 2) d += track.length;
  kart.progress = d;
  kart.lap = Math.max(1, Math.floor(kart.progress / track.length) + 1);
}

export function applyBoost(kart, duration, power, fx) {
  if (duration <= 0) return;
  kart.boost = Math.max(kart.boost, duration);
  kart.boostPower = Math.max(kart.boostPower, power);
  if (fx) fx.boost(kart, power);
}

export function applySlow(kart, fx) {
  if (kart.invuln > 0 || kart.finished) return false;
  if (kart.shield > 0) {
    kart.shield = 0;
    kart.invuln = 0.6;
    if (fx) fx.shieldBreak(kart);
    return false;
  }
  kart.slow = Math.max(kart.slow, 2.6);
  kart.speed *= 0.62;
  kart.vx *= 0.62;
  kart.vy *= 0.62;
  if (fx) fx.slowHit(kart);
  return true;
}

export function applyHit(kart, fx) {
  if (kart.invuln > 0 || kart.finished) return false;
  if (kart.shield > 0) {
    kart.shield = 0;
    kart.invuln = 0.6;
    if (fx) fx.shieldBreak(kart);
    return false;
  }
  kart.spin = 0.85;
  kart.invuln = 1.5;
  kart.speed *= 0.32;
  kart.vx *= 0.32;
  kart.vy *= 0.32;
  kart.charge = 0;
  kart.tier = 0;
  kart.drifting = false;
  if (fx) fx.spinout(kart);
  return true;
}

export function stepKart(kart, input, track, dt, fx, raceTime) {
  const L = track.length;
  kart.padCooldown = Math.max(0, kart.padCooldown - dt);
  kart.invuln = Math.max(0, kart.invuln - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.boost = Math.max(0, kart.boost - dt);
  kart.slow = Math.max(0, kart.slow - dt);
  if (kart.boost === 0) kart.boostPower = 1;

  const pr = track.project(kart.x, kart.y, kart.idx);
  kart.idx = pr.idx;
  kart.s = pr.s;
  const sc = track.distToShortcut(kart.x, kart.y);
  const onSC = track.shortcut && sc.dist < track.shortcut.halfWidth + 4;
  kart.onShortcut = !!onSC;
  const roadDist = Math.min(pr.dist, onSC ? sc.dist : Infinity);
  kart.offroad = roadDist > track.halfWidth - 2 && !onSC;

  // Signed arc progress (handles the start/finish wrap smoothly).
  let d = pr.s - kart.prevS;
  if (d > L / 2) d -= L;
  if (d < -L / 2) d += L;
  kart.progress += d;
  kart.prevS = pr.s;
  const newLap = Math.floor(kart.progress / L) + 1;
  if (newLap > kart.lap && newLap <= 3 && !kart.finished) {
    kart.lap = newLap;
    kart.lastLap = raceTime - kart.lapStart;
    if (kart.bestLap === null || kart.lastLap < kart.bestLap) kart.bestLap = kart.lastLap;
    kart.lapStart = raceTime;
    if (fx) fx.lap(kart, newLap);
  }
  if (kart.progress >= 3 * L && !kart.finished) {
    kart.finished = true;
    kart.finishTime = raceTime;
    if (fx) fx.finish(kart);
  }

  if (kart.spin > 0) {
    kart.spin = Math.max(0, kart.spin - dt);
    kart.angle += dt * 14.5;
    kart.vx *= 0.965;
    kart.vy *= 0.965;
    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;
    kart.speed = Math.hypot(kart.vx, kart.vy);
    return;
  }

  const steer = Math.max(-1, Math.min(1, input.steer || 0));
  const throttle = Math.max(-1, Math.min(1, input.throttle || 0));
  kart.steer = steer;
  kart.throttle = throttle;

  const baseMax = 258 * (kart.isPlayer ? 1 : (0.74 + kart.skill * 0.26));
  const boostMult = kart.boost > 0 ? kart.boostPower : 1;
  const surfaceMult = kart.offroad ? 0.70 : (kart.onShortcut ? 1.04 : 1);
  const slowMult = kart.slow > 0 ? 0.56 : 1;
  const maxSpeed = baseMax * boostMult * surfaceMult * slowMult;

  // Drift: hold SHIFT while steering at speed to slide and fill the charge gauge.
  const canDrift = input.drift && Math.abs(steer) > 0.18 && kart.speed > 90 &&
    (kart.drifting ? pr.dist < track.halfWidth + 22 : !kart.offroad);
  if (canDrift) {
    if (!kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(steer); kart.charge = 0; }
    kart.charge += dt * (1.24 + 0.34 * Math.abs(steer));
    const nextTier = kart.charge >= DRIFT_FULL ? 3 : (kart.charge >= DRIFT_MARKS[1] ? 2 : (kart.charge >= DRIFT_MARKS[0] ? 1 : 0));
    if (nextTier > kart.tier && fx) fx.driftTier(kart, nextTier);
    kart.tier = nextTier;
    if (fx && (fx && fx.rand ? fx.rand() : 0.5) < 0.75) fx.driftSpark(kart);
  } else if (kart.drifting) {
    if (kart.tier > 0) {
      const d = DRIFT_TIERS[kart.tier];
      kart.charge = 0;
      kart.tier = 0;
      applyBoost(kart, d.boost, d.power, fx);
      if (fx) fx.driftRelease(kart, d);
    }
    kart.drifting = false;
    kart.charge = 0;
  }

  const speedFactor = Math.min(1, 0.35 + kart.speed / 170);
  const turnRate = (kart.drifting ? 1.60 : 2.30) * speedFactor;
  const driftBias = kart.drifting ? kart.driftDir * 0.12 : 0;
  kart.angle += (steer + driftBias) * turnRate * dt;

  // Gentle corner assist when the player lets go of steering, like a real kart's caster.
  if (Math.abs(steer) < 0.08 && !kart.drifting && kart.speed > 40) {
    let diff = Math.atan2(pr.p.ty, pr.p.tx) - kart.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    kart.angle += Math.max(-1.15 * dt, Math.min(1.15 * dt, diff * 1.45 * dt));
  }

  const cos = Math.cos(kart.angle), sin = Math.sin(kart.angle);
  const accel = (throttle >= 0 ? 380 * throttle : 260 * throttle) * (kart.slow > 0 ? 0.62 : 1);
  kart.vx += cos * accel * dt;
  kart.vy += sin * accel * dt;

  // Grip: strong normally, loose while drifting so the kart visibly slides.
  const grip = kart.drifting ? 0.972 : (kart.offroad ? 0.90 : 0.80);
  const vx = kart.vx * grip + cos * kart.speed * (1 - grip);
  const vy = kart.vy * grip + sin * kart.speed * (1 - grip);
  kart.vx = vx; kart.vy = vy;

  const sp = Math.hypot(kart.vx, kart.vy);
  if (sp > maxSpeed) {
    kart.vx = kart.vx / sp * maxSpeed;
    kart.vy = kart.vy / sp * maxSpeed;
  }
  if (throttle === 0 && !kart.drifting) {
    kart.vx *= 0.992; kart.vy *= 0.992;
  }
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = Math.hypot(kart.vx, kart.vy);
  kart.wheelPhase += kart.speed * dt * 0.06;

  // Boost pads.
  if (kart.padCooldown <= 0) {
    for (const pad of track.boostPads) {
      if ((kart.x - pad.x) ** 2 + (kart.y - pad.y) ** 2 < 23 ** 2) {
        kart.padCooldown = 0.75;
        applyBoost(kart, 0.95, 1.42, fx);
        if (fx) fx.pad(kart);
        break;
      }
    }
  }

  // Soft fence follows whichever surface (main road or shortcut) the kart is on.
  const after = track.project(kart.x, kart.y, kart.idx);
  const scAfter = track.shortcut ? track.distToShortcut(kart.x, kart.y) : null;
  const mainOver = after.dist - (track.halfWidth + 44);
  const scOver = scAfter ? scAfter.dist - (track.shortcut.halfWidth + 44) : Infinity;
  if (mainOver > 0 && scOver > 0) {
    const useSc = scOver < mainOver;
    const p = useSc ? scAfter.p : after.p;
    const nx = useSc ? -p.ty : p.nx;
    const ny = useSc ? p.tx : p.ny;
    const side = Math.sign((kart.x - p.x) * nx + (kart.y - p.y) * ny) || 1;
    const push = Math.min(mainOver, scOver) * 0.55;
    kart.x -= nx * side * push;
    kart.y -= ny * side * push;
    kart.vx *= 0.78; kart.vy *= 0.78;
  }
  if (kart.offroad && fx && fx.rand() < 0.18) fx.dust(kart);
  if (kart.boost > 0 && fx && fx.rand() < 0.85) fx.flame(kart);
  if (kart.slow > 0 && fx && fx.rand() < 0.45) fx.slowDrip(kart);
}

export function resolveKartCollisions(karts, fx) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      if (a.finished && b.finished) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= 23 || d < 0.001) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = (23 - d) * 0.5;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const imp = -rel * 0.45;
        a.vx -= nx * imp; a.vy -= ny * imp;
        b.vx += nx * imp; b.vy += ny * imp;
        if (fx && Math.abs(rel) > 90) fx.bump(a, b);
      }
    }
  }
}
