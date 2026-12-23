// Visible item tiles, deterministic roll, and the four items: TURBO, SHIELD, OIL (slow slick), SPARK.
import { ITEMS, TILE_RESPAWN } from './config.js';
import { applyBoost, applySlow, applyHit } from './physics.js';

const ITEM_KEYS = Object.keys(ITEMS);

export function rollItem(seed = 0) {
  // Deterministic selection from a 32-bit seed; used for item tests and fallback rolls.
  let a = (seed >>> 0) || 1;
  a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
  return ITEM_KEYS[a % ITEM_KEYS.length];
}

export function useItem(world, kart, fx = () => {}) {
  if (!kart.item || kart.finished) return false;
  const kind = kart.item;
  kart.item = null;
  const track = world.track;

  if (kind === 'TURBO') {
    applyBoost(kart, 1.15, 1.50);
  } else if (kind === 'SHIELD') {
    kart.shield = 6.5;
  } else if (kind === 'OIL') {
    const bx = kart.x - Math.cos(kart.velAngle) * 30;
    const by = kart.y - Math.sin(kart.velAngle) * 30;
    const p = track.project(bx, by, kart.s);
    world.slicks.push({
      id: ++world.entitySeq, owner: kart.id, x: bx, y: by,
      s: p.s, lat: p.lat, life: 20, armed: 0.25,
    });
  } else if (kind === 'SPARK') {
    let target = null;
    let best = Infinity;
    for (const other of world.karts) {
      if (other.id === kart.id || other.finished) continue;
      const gap = track.forwardGap(kart.s, other.s);
      if (gap > 5 && gap < 560 && gap < best) { best = gap; target = other; }
    }
    if (!target) {
      for (const other of world.karts) {
        if (other.id === kart.id || other.finished) continue;
        const gap = track.forwardGap(kart.s, other.s);
        if (gap < best) { best = gap; target = other; }
      }
    }
    world.projectiles.push({
      id: ++world.entitySeq, owner: kart.id, targetId: target ? target.id : -1,
      x: kart.x + Math.cos(kart.velAngle) * 24, y: kart.y + Math.sin(kart.velAngle) * 24,
      s: kart.s, lat: kart.lat, angle: kart.velAngle, speed: 630, life: 4.5,
    });
  }
  fx('itemUse', { kart, kind });
  return true;
}

export function updateItems(world, dt, fx = () => {}) {
  const track = world.track;
  world.itemFlash = Math.max(0, world.itemFlash - dt);

  for (const box of track.itemBoxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) {
        box.active = true;
        box.respawn = 0;
        box.flash = 0.65;
        fx('tileRespawn', { box });
      }
    } else if (box.flash > 0) {
      box.flash = Math.max(0, box.flash - dt);
    }
    if (!box.active) continue;
    for (const kart of world.karts) {
      if (kart.finished || kart.pickupCooldown > 0 || kart.item) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 23) {
        kart.item = box.kind; // The tile shows exactly what you get.
        kart.pickupCooldown = 0.4;
        box.active = false;
        box.respawn = TILE_RESPAWN;
        box.flash = 0.8;
        world.itemFlash = kart.isPlayer ? 0.85 : world.itemFlash;
        fx('pickup', { kart, box, kind: box.kind });
        break;
      }
    }
  }

  // Orange slowdown slicks: 2.6s slow, never spinout.
  for (let i = world.slicks.length - 1; i >= 0; i--) {
    const slick = world.slicks[i];
    slick.life -= dt;
    slick.armed -= dt;
    if (slick.life <= 0) { world.slicks.splice(i, 1); continue; }
    if (slick.armed > 0) continue;
    for (const kart of world.karts) {
      if (kart.id === slick.owner || kart.finished || kart.onShortcut) continue;
      if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < 23) {
        applySlow(kart, 2.6);
        slick.life = 0;
        fx('slowHit', { kart, slick });
        break;
      }
    }
  }

  // Red homing SPARK bolts: spinout on hit, consumed by shield.
  for (let i = world.projectiles.length - 1; i >= 0; i--) {
    const bolt = world.projectiles[i];
    bolt.life -= dt;
    let target = world.karts[bolt.targetId];
    if (!target || target.finished) {
      target = null;
      for (const k of world.karts) if (k.id !== bolt.owner && !k.finished) { target = k; bolt.targetId = k.id; break; }
    }
    if (bolt.life <= 0 || !target) { world.projectiles.splice(i, 1); continue; }
    const dx = target.x - bolt.x, dy = target.y - bolt.y;
    const d = Math.hypot(dx, dy) || 1;
    bolt.angle = Math.atan2(dy, dx);
    const step = Math.min(bolt.speed * dt, d);
    bolt.x += (dx / d) * step;
    bolt.y += (dy / d) * step;
    const pj = track.project(bolt.x, bolt.y, bolt.s);
    bolt.s = pj.s; bolt.lat = pj.lat;
    if (d < 26) {
      const res = applyHit(target);
      bolt.life = 0;
      fx(res === 'shield' ? 'shieldBreak' : 'hit', { kart: target, bolt });
      world.projectiles.splice(i, 1);
      continue;
    }
    for (const other of world.karts) {
      if (other.id === bolt.owner || other.id === target.id || other.finished) continue;
      if (Math.hypot(other.x - bolt.x, other.y - bolt.y) < 22) {
        const res = applyHit(other);
        bolt.life = 0;
        fx(res === 'shield' ? 'shieldBreak' : 'hit', { kart: other, bolt });
        break;
      }
    }
    if (bolt.life <= 0) world.projectiles.splice(i, 1);
  }
}
