// AI drivers: CHASE hunts tiles and pushes, BLOCK guards the inside line and drops slicks, ITM times items.
import { clamp } from './config.js';

const angleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function aiInput(world, kart, dt) {
  const track = world.track;
  const L = track.L;
  const player = world.karts[0];

  // One-shot shortcut commitment per lap: no per-frame flip-flop.
  if (kart.aiSCLap !== kart.lap) {
    kart.aiSCLap = kart.lap;
    kart.aiSC = kart.tier === 'ACE' || (kart.tier === 'PRO' && kart.agg >= 0.65) || (kart.role === 'CHASE' && kart.agg >= 0.85);
  }
  kart.aiCool = Math.max(0, kart.aiCool - dt);

  const aheadPkg = track.pointAt(kart.s + 70);
  const curv = aheadPkg.curv;
  const behindPlayer = player.distance > kart.distance;
  const gapToPlayer = track.forwardGap(player.s, kart.s); // player behind kart if small
  let targetLat = kart.line;
  let gas = 1;
  let brake = 0;
  let drift = false;

  if (kart.role === 'CHASE') {
    if (behindPlayer) gas = 1;
    let bestBox = null;
    let bestGap = 260;
    for (const box of track.itemBoxes) {
      if (!box.active || (box.kind !== 'TURBO' && box.kind !== 'SPARK')) continue;
      const gap = track.forwardGap(kart.s, box.s);
      if (gap > 35 && gap < bestGap) { bestGap = gap; bestBox = box; }
    }
    if (bestBox) targetLat = bestBox.lat;
    else targetLat = clamp(kart.line - Math.sign(curv) * 8, -20, 20);
  } else if (kart.role === 'BLOCK') {
    const playerBehind = gapToPlayer > 4 && gapToPlayer < 155;
    if (playerBehind) {
      // Slide across to cover the player's line and hold the inside on bends.
      targetLat = clamp(player.lat * 0.85 + (curv > 0 ? 3 : -3), -19, 19);
      gas = 0.92;
    } else {
      targetLat = clamp(kart.line - Math.sign(curv) * 10, -20, 20);
    }
  } else {
    // ITM: hold a tidy line, dodgetile clusters only when empty.
    targetLat = clamp(kart.line + (curv > 0 ? -6 : 6), -20, 20);
    if (kart.slow > 0) targetLat = clamp(kart.line, -12, 12);
  }

  // Aim at the shortcut path once committed and near its mouth.
  const sc = track.shortcut;
  const nearEntry = track.forwardGap(kart.s, sc.startS) < 90;
  const onCut = kart.onShortcut || (kart.aiSC && nearEntry);
  let tx, ty;
  if (onCut) {
    const prog = kart.onShortcut ? kart.scProg + 55 + kart.speed * 0.28 : 0;
    const pt = sc.pointAt(Math.min(sc.length, prog));
    tx = pt.x + pt.nx * clamp(targetLat * 0.4, -10, 10);
    ty = pt.y + pt.ny * clamp(targetLat * 0.4, -10, 10);
  } else {
    const look = 60 + kart.speed * 0.30;
    const pt = track.pointAt(kart.s + look);
    tx = pt.x + pt.nx * targetLat;
    ty = pt.y + pt.ny * targetLat;
  }
  const desired = Math.atan2(ty - kart.y, tx - kart.x);
  let steer = clamp(angleDiff(kart.angle, desired) * 2.15, -1, 1);

  // Corner braking for rookies and tight hairpins.
  if (Math.abs(curv) > 0.014 && kart.speed > 340 * kart.pace) {
    brake = kart.tier === 'ROOKIE' ? 0.35 : 0.12;
    gas = 0.75;
  }
  drift = kart.tier !== 'ROOKIE' && Math.abs(curv) > 0.0075 && kart.speed > 230
    && Math.abs(steer) > 0.42 && kart.driftCharge < 1.35;

  // Item timing by role.
  let useItem = false;
  if (kart.item && kart.aiCool <= 0 && kart.spin <= 0) {
    if (kart.role === 'CHASE') {
      useItem = kart.item === 'TURBO' || kart.item === 'SPARK';
    } else if (kart.role === 'BLOCK') {
      const playerBehind = gapToPlayer > 4 && gapToPlayer < 210;
      useItem = (kart.item === 'OIL' && playerBehind) || (kart.item === 'TURBO' && Math.abs(curv) < 0.006);
    } else {
      let nearestAhead = Infinity;
      let nearestBehind = Infinity;
      for (const other of world.karts) {
        if (other.id === kart.id || other.finished) continue;
        const g = track.forwardGap(kart.s, other.s);
        nearestAhead = Math.min(nearestAhead, g);
        nearestBehind = Math.min(nearestBehind, L - g);
      }
      useItem = (kart.item === 'SHIELD' && nearestBehind < 150)
        || (kart.item === 'SPARK' && nearestAhead < 340)
        || (kart.item === 'TURBO' && Math.abs(curv) < 0.005)
        || (kart.item === 'OIL' && nearestBehind < 170);
    }
    if (useItem) kart.aiCool = 1.2 + (1 - kart.agg) * 1.8;
  }

  return { gas, brake, steer, drift, useItem, targetLat, shortcut: kart.aiSC };
}
