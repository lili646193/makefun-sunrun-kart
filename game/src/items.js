// items.js — item crate pickups, comeback-weighted roulette, spark shots and oil slicks.
import { applyBoost, applyHit } from './physics.js';
import { ITEMS } from './config.js';

const TYPES = Object.keys(ITEMS);

export function rollItem(rank, rand) {
  // Trailing karts draw more TURBO and SPARK for genuine comeback potential.
  const weights = rank <= 3
    ? [0.18, 0.16, 0.34, 0.32]
    : rank <= 6
      ? [0.28, 0.26, 0.24, 0.22]
      : [0.38, 0.34, 0.16, 0.12];
  const r = rand();
  let acc = 0;
  for (let i = 0; i < TYPES.length; i++) {
    acc += weights[i];
    if (r <= acc) return TYPES[i];
  }
  return 'TURBO';
}

export function useItem(kart, world) {
  if (!kart.item || kart.spin > 0 || kart.finished) return false;
  const kind = kart.item;
  kart.item = null;
  const fx = world.fx;

  if (kind === 'TURBO') {
    applyBoost(kart, 1.15, 1.50, fx);
    fx.itemUse(kart, kind);
  } else if (kind === 'SHIELD') {
    kart.shield = 6.5;
    fx.itemUse(kart, kind);
  } else if (kind === 'OIL') {
    world.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 28,
      y: kart.y - Math.sin(kart.angle) * 28,
      owner: kart, life: 8.0, age: 0,
    });
    fx.itemUse(kart, kind);
  } else if (kind === 'SPARK') {
    let target = null, best = 340;
    for (const o of world.karts) {
      if (o === kart || o.finished) continue;
      const gap = o.progress - kart.progress;
      if (gap > 0 && gap < best) { best = gap; target = o; }
    }
    world.projectiles.push({
      x: kart.x + Math.cos(kart.angle) * 24,
      y: kart.y + Math.sin(kart.angle) * 24,
      angle: kart.angle,
      owner: kart, target, life: 2.4,
    });
    fx.itemUse(kart, kind);
  }
  return true;
}

export function updateItems(world, dt) {
  const { track, karts, fx } = world;

  // Crates.
  for (const box of track.itemBoxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const k of karts) {
      if (k.item || k.finished) continue;
      if ((k.x - box.x) ** 2 + (k.y - box.y) ** 2 < 22 ** 2) {
        const rank = karts.filter(o => !o.finished && o.progress > k.progress).length + 1;
        k.item = rollItem(rank, world.rand);
        box.active = false;
        box.respawn = 4.5;
        fx.pickup(k, k.item);
        break;
      }
    }
  }

  // Spark projectiles: curve toward the nearest kart ahead, spin out on contact.
  for (let i = world.projectiles.length - 1; i >= 0; i--) {
    const p = world.projectiles[i];
    p.life -= dt;
    if (p.target && !p.target.finished) {
      const want = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      let diff = want - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff));
    }
    p.x += Math.cos(p.angle) * 430 * dt;
    p.y += Math.sin(p.angle) * 430 * dt;
    fx.sparkTrail(p);
    let hit = p.life <= 0;
    if (!hit) {
      for (const k of karts) {
        if (k === p.owner || k.finished) continue;
        if ((k.x - p.x) ** 2 + (k.y - p.y) ** 2 < 20 ** 2) {
          applyHit(k, fx);
          hit = true;
          break;
        }
      }
    }
    if (hit) world.projectiles.splice(i, 1);
  }

  // Oil slicks.
  for (let i = world.slicks.length - 1; i >= 0; i--) {
    const s = world.slicks[i];
    s.life -= dt; s.age += dt;
    if (s.life <= 0) { world.slicks.splice(i, 1); continue; }
    for (const k of karts) {
      if (k.finished || (k === s.owner && s.age < 0.9)) continue;
      if ((k.x - s.x) ** 2 + (k.y - s.y) ** 2 < 19 ** 2) {
        applyHit(k, fx);
        world.slicks.splice(i, 1);
        break;
      }
    }
  }
}
