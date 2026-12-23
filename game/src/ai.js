// ai.js — nine rival drivers with three distinct roles (CHASE / BLOCK / ITEM),
// skill tiers, racing lines, shortcut choices, visible-tile targeting and item tactics.
import { forwardGap } from './tracks.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const PREFERRED_TILES = {
  CHASE: { TURBO: 3, SPARK: 2, SHIELD: 1, OIL: 0 },
  BLOCK: { OIL: 3, SHIELD: 2, TURBO: 1, SPARK: 0 },
  ITEM:  { SHIELD: 2, OIL: 3, SPARK: 2, TURBO: 1 },
};

// Pick a nearby visible tile that matches the driver's role, if worth swerving for.
function chooseTile(kart, track, role) {
  if (kart.item) return null;
  const pref = PREFERRED_TILES[role] || PREFERRED_TILES.CHASE;
  const L = track.length;
  let best = null, bestScore = 0;
  for (const box of track.itemBoxes) {
    if (!box.active) continue;
    const ahead = forwardGap(kart.s, box.s, L);
    if (ahead < 18 || ahead > 210) continue;
    const weight = pref[box.kind] ?? 0;
    if (weight <= 0) continue;
    const laneCost = Math.abs(box.lat - kart.line) * 0.022;
    const score = weight * 1.4 - ahead / 180 - laneCost;
    if (score > bestScore) { bestScore = score; best = box; }
  }
  return best;
}

export function aiInput(kart, track, player, raceTime, dt, world) {
  const L = track.length;
  const lookahead = 72 + kart.speed * 0.20;
  const role = kart.role || 'CHASE';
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
    let lat = kart.line + weave;

    // CHASE / ITEM: steer toward a visible item tile that fits their role.
    const tile = chooseTile(kart, track, role);
    if (tile) lat = tile.lat;

    // BLOCK: when the player is right behind, slide across to defend the inside line.
    if (role === 'BLOCK' && !kart.item) {
      const behind = kart.progress - player.progress;
      if (behind > 8 && behind < 165) {
        const pLat = track.project(player.x, player.y, player.idx).lat;
        lat = Math.max(-19, Math.min(19, pLat * 0.85 + kart.line * 0.15));
      }
    }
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

  // Role-based pace: CHASE pushes harder when behind, BLOCK holds the line ahead,
  // ITEM drivers balance pace with tile collection. Gentle rubber-banding keeps it fair.
  const gap = kart.progress - player.progress;
  if (role === 'CHASE' && gap < -70 && kart.boost <= 0) throttle *= 1.075;
  if (role === 'BLOCK' && gap > 0 && gap < 150) throttle *= 1.025;
  if (gap > 420 && kart.skill < 0.96) throttle *= 0.93;
  if (gap < -520 && kart.skill > 0.77 && kart.boost <= 0) throttle *= 1.04;
  if (kart.slow > 0) throttle = Math.min(1, throttle * 1.05);

  // Rivals hold a clean grip line; drift-charge boosting is the player's skill expression.
  const drift = false;

  kart.aiItemTimer -= dt;
  if (kart.item && kart.aiItemTimer <= 0) {
    const aheadRival = world.karts.some(o => o !== kart && !o.finished && o.progress > kart.progress && o.progress < kart.progress + 250);
    const behindRival = world.karts.some(o => o !== kart && !o.finished && o.progress < kart.progress && o.progress > kart.progress - 180);
    let use = false;
    if (role === 'CHASE') {
      if (kart.item === 'TURBO') use = Math.abs(err) < 0.26;
      else if (kart.item === 'SPARK') use = aheadRival;
      else if (kart.item === 'SHIELD') use = aheadRival || behindRival;
      else if (kart.item === 'OIL') use = aheadRival && gap < 0;
    } else if (role === 'BLOCK') {
      if (kart.item === 'OIL') use = behindRival && gap > 0;
      else if (kart.item === 'SHIELD') use = true;
      else if (kart.item === 'TURBO') use = Math.abs(err) < 0.18 && gap < 400;
      else if (kart.item === 'SPARK') use = aheadRival;
    } else {
      // ITEM: hold the tile until a target is in range.
      if (kart.item === 'TURBO') use = Math.abs(err) < 0.22 && (aheadRival || gap < 0);
      else if (kart.item === 'SHIELD') use = behindRival || kart.slow > 0;
      else if (kart.item === 'SPARK') use = aheadRival;
      else if (kart.item === 'OIL') use = behindRival;
    }
    if (use) { world.useItem(kart); kart.aiItemTimer = 1.2 + (kart.gridIndex % 3) * 0.3; }
  }

  return { steer, throttle, drift };
}
