// ai.js — nine rival drivers with three skill tiers, racing lines, shortcut choices and item tactics.
import { forwardGap } from './tracks.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function aiInput(kart, track, player, raceTime, dt, world) {
  const L = track.length;
  const lookahead = 72 + kart.speed * 0.20;
  let tx, ty;

  // ACE and PRO rivals commit to the shortcut once at its entrance, then follow
  // it strictly forward until the exit (no per-frame re-decision / oscillation).
  const sc = track.shortcut;
  let onShortcutLine = false;
  if (sc && kart.skill > 0.84) {
    const line = sc.line;
    let nearIdx = 0, nearD2 = Infinity;
    for (let i = 0; i < line.length; i++) {
      const d2 = (line[i].x - kart.x) ** 2 + (line[i].y - kart.y) ** 2;
      if (d2 < nearD2) { nearD2 = d2; nearIdx = i; }
    }
    const scEntry = track.spec.shortcut.from * L;
    if (!kart.aiSC && forwardGap(kart.s, scEntry, L) < 95) kart.aiSC = true;
    if (kart.aiSC) {
      if (nearIdx >= line.length - 6 || Math.sqrt(nearD2) > sc.halfWidth + 70) {
        kart.aiSC = false;
      } else {
        const aim = line[Math.min(line.length - 1, nearIdx + 12)];
        tx = aim.x; ty = aim.y;
        onShortcutLine = true;
      }
    }
  }
  if (!onShortcutLine) {
    const p = track.pointAt(kart.s + lookahead);
    const weave = Math.sin(raceTime * 0.55 + kart.aiPhase) * 5;
    const lat = kart.line + weave;
    tx = p.x + p.nx * lat;
    ty = p.y + p.ny * lat;
  }

  const desired = Math.atan2(ty - kart.y, tx - kart.x);
  const err = wrapAngle(desired - kart.angle);
  const steer = Math.max(-1, Math.min(1, err * 2.15));

  let throttle = 1;
  if (Math.abs(err) > 0.85 && kart.skill < 0.86) throttle = 0.72;
  else if (Math.abs(err) > 0.62 && kart.skill < 0.82) throttle = 0.82;
  // Skill-based cornering: lower tiers lift before tight bends, ACEs carry speed.
  const pA = track.pointAt(kart.s + lookahead);
  const pB = track.pointAt(kart.s + lookahead + 95);
  const bend = Math.abs(wrapAngle(Math.atan2(pB.ty, pB.tx) - Math.atan2(pA.ty, pA.tx)));
  if (bend > 0.28 && kart.speed > 170) {
    const lift = Math.min(0.34, (bend - 0.28) * 0.85) * (1.15 - kart.skill);
    throttle = Math.min(throttle, 1 - lift);
  }
  // Gentle rubber-banding keeps the pack close without feeling rigged.
  if (kart.progress > player.progress + 420 && kart.skill < 0.96) throttle *= 0.93;
  if (kart.progress < player.progress - 520 && kart.skill > 0.77 && kart.boost <= 0) throttle *= 1.04;

  // Rivals hold a clean grip line; drift-charge boosting is the player's skill expression.
  const drift = false;

  kart.aiItemTimer -= dt;
  if (kart.item && kart.aiItemTimer <= 0) {
    let use = false;
    if (kart.item === 'TURBO') use = Math.abs(err) < 0.22;
    else if (kart.item === 'SHIELD') use = true;
    else if (kart.item === 'SPARK') use = world.karts.some(o => o !== kart && o.progress > kart.progress && o.progress < kart.progress + 250);
    else if (kart.item === 'OIL') use = world.karts.some(o => o !== kart && o.progress < kart.progress && o.progress > kart.progress - 180);
    if (use) { world.useItem(kart); kart.aiItemTimer = 1.6 + (kart.gridIndex % 3) * 0.35; }
  }

  return { steer, throttle, drift };
}
