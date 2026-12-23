// shots.js — deterministic ?shot=title|race|drift|finish director for reproducible screenshots.
import { LAPS, STEP, DRIFT_FULL } from './config.js';
import { snapKartToTrack } from './physics.js';

function placeKart(kart, track, progressFromStart, lat) {
  const p = track.pointAt(track.startS + progressFromStart);
  kart.x = p.x + p.nx * lat;
  kart.y = p.y + p.ny * lat;
  kart.angle = Math.atan2(p.ty, p.tx);
  kart.speed = 215;
  kart.vx = p.tx * 215;
  kart.vy = p.ty * 215;
  kart.progress = progressFromStart;
  kart.lap = Math.max(1, Math.min(LAPS, Math.floor(progressFromStart / track.length) + 1));
  snapKartToTrack(kart, track);
  kart.progress = progressFromStart;
  kart.lap = Math.max(1, Math.min(LAPS, Math.floor(progressFromStart / track.length) + 1));
}

export function applyShot(world, shot, ui) {
  const track = world.track;
  const L = track.length;
  world.shot = shot;
  world.particles = [];
  world.floaters = [];
  world.projectiles = [];
  world.slicks = [];
  world.phase = shot === 'title' ? 'title' : 'race';
  world.countdown = 0;
  world.cameraZoom = 1;

  ui.showTitle(shot === 'title');
  ui.showFinish(shot === 'finish');

  if (shot === 'title') {
    world.raceTime = 0;
    for (let i = 0; i < world.karts.length; i++) placeKart(world.karts[i], track, -30 - i * 32, (i % 2 ? 14 : -14));
    return;
  }

  if (shot === 'race') {
    world.raceTime = 36.42;
    // AURORA RIDGE: player in 4th on lap 2, approaching a row of labelled item tiles.
    const base = L * 1.625;
    const p = world.player;
    placeKart(p, track, base, 0);
    const rivals = world.karts.filter(k => !k.isPlayer);
    const offsets = [420, 330, 240, -70, -155, -245, -340, -430, -520];
    const lats = [-10, 10, -12, 11, -9, 8, -6, 10, -10];
    for (let i = 0; i < rivals.length; i++) {
      placeKart(rivals[i], track, base + offsets[i], lats[i]);
      rivals[i].lapStart = 26.0;
      rivals[i].bestLap = 18.4 + (i % 4) * 0.6;
    }
    p.lapStart = 26.0;
    p.bestLap = 19.59;
    p.item = 'TURBO';
    p.boost = 0.42;
    p.boostPower = 1.46;
    p.drifting = false;
    world.fx.flame(p);
    world.fx.flame(p);
    world.fx.floater(p, '>> TURBO', '#ffd24a', 20);
    world.floaters.push({ x: p.x, y: p.y - 62, text: 'LAP 2', color: '#7be3e0', size: 18, life: 1.2, maxLife: 1.2 });
    // A dropped SLOW TRAP visible on the road ahead.
    const sp = track.pointAt(track.startS + base + 108);
    world.slicks.push({ x: sp.x + sp.nx * -8, y: sp.y + sp.ny * -8, owner: rivals[0], life: 9, age: 1, kind: 'OIL' });
    return;
  }

  if (shot === 'drift') {
    world.raceTime = 24.86;
    // Player mid-drift through the hairpin at 47.5% of the lap.
    const s = L * 0.475;
    const p = world.player;
    placeKart(p, track, s, -12);
    const pr = track.pointAt(track.startS + s);
    p.angle = Math.atan2(pr.ty, pr.tx) + 0.34;
    p.drifting = true;
    p.driftDir = 1;
    p.charge = DRIFT_FULL * 1.02;
    p.tier = 3;
    p.item = 'SPARK';
    p.lapStart = 6.1;
    p.bestLap = 18.8;
    for (let i = 0; i < 34; i++) world.fx.driftSpark(p);
    for (let i = 0; i < 12; i++) world.fx.dust(p);
    world.floaters.push({ x: p.x, y: p.y - 46, text: 'ULTRA READY', color: '#ff4df0', size: 22, life: 1.5, maxLife: 1.5 });
    const rivalOffsets = [135, 78, -105, -180, -245, -320, 260, 340, -390];
    const rivals = world.karts.filter(k => !k.isPlayer);
    for (let i = 0; i < rivals.length; i++) {
      placeKart(rivals[i], track, s + rivalOffsets[i], ((i % 3) - 1) * 12);
    }
    world.cameraZoom = 1.18;
    return;
  }

  if (shot === 'finish') {
    world.raceTime = 38.42;
    const p = world.player;
    placeKart(p, track, L * 3 + 4, 0);
    p.finished = true;
    p.finishTime = 38.42;
    p.bestLap = 18.21;
    p.lastLap = 18.42;
    p.item = 'TURBO';
    p.boost = 0.55;
    p.boostPower = 1.50;
    const behind = [L * 3 - 42, L * 3 - 88, L * 3 - 130, L * 3 - 190, L * 3 - 245,
                    L * 3 - 310, L * 3 - 380, L * 3 - 455, L * 3 - 520];
    let bi = 0;
    for (let i = 0; i < world.karts.length; i++) {
      const k = world.karts[i];
      if (k.isPlayer) continue;
      placeKart(k, track, behind[bi], ((bi % 3) - 1) * 12);
      k.finished = false;
      bi++;
    }
    for (let i = 0; i < 30; i++) world.fx.confetti(p);
    ui.fillResults(world);
  }
}
