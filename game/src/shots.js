// Deterministic four-state shot compositions for ?shot=title|race|drift|finish.
import { W, H, DRIFT_FULL, ITEMS } from './config.js';
import { snapKartToTrack } from './physics.js';
import { formatTime } from './hud.js';

function placeKartAround(kart, track, distance, lat) {
  const s = track.wrapS(distance);
  snapKartToTrack(kart, track, s, lat);
  kart.distance = distance;
  kart.lap = Math.max(1, Math.floor(distance / track.L) + 1);
  kart.speed = 360;
  kart.velAngle = kart.angle;
}

function sparkBurst(world, x, y, n, colors) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const sp = 60 + (i % 5) * 28;
    world.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.7 + (i % 4) * 0.12, maxLife: 0.9,
      size: 2 + (i % 3), color: colors[i % colors.length], type: 'streak',
    });
  }
}

export function applyShot(world, shot, ui) {
  ui.shot = shot;
  ui.frozen = true;
  ui.cameraZoom = 1;
  ui.muted = false;
  world.time = 0;
  world.floaters = [];
  world.particles = [];
  world.slicks = [];
  world.projectiles = [];
  world.finishOrder = [];
  world.itemFlash = 0;
  world.entitySeq = 0;
  const track = world.track;
  const player = world.karts[0];
  ui.player = player;

  if (shot === 'title') {
    ui.state = 'title';
    world.time = 1.2;
    return;
  }

  if (shot === 'race') {
    ui.state = 'race';
    ui.countdownText = '';
    world.time = 74.6;
    const base = track.L * 1.625;
    placeKartAround(player, track, base, 4);
    player.place = 2;
    player.item = 'TURBO';
    player.boost = 0.95;
    player.boostMult = 1.50;
    player.speed = 455;
    player.lapStart = 50.1;
    player.bestLap = 24.5;
    // Orange slowdown slick ahead of the player.
    const ahead = track.pointAt(track.wrapS(player.s + 125));
    world.slicks.push({
      id: ++world.entitySeq, owner: 3, x: ahead.x + ahead.nx * 2, y: ahead.y + ahead.ny * 2,
      s: track.wrapS(player.s + 125), lat: 2, life: 18, armed: 0,
    });
    const layout = [
      [-160, -14], [85, -16], [175, 14], [230, -8], [-240, 16], [300, 0], [-95, 20], [140, -22], [40, 22],
    ];
    for (let i = 1; i < world.karts.length; i++) {
      const [ds, lat] = layout[i - 1];
      placeKartAround(world.karts[i], track, base + ds, lat);
      world.karts[i].place = ds > 0 ? 1 : i + 1;
      world.karts[i].item = (i % 3 === 0) ? 'OIL' : null;
    }
    world.itemFlash = 0.75;
    world.floaters.push({ x: player.x, y: player.y - 54, text: '>> TURBO', color: ITEMS.TURBO.color, life: 1.2, maxLife: 1.2, size: 20 });
    sparkBurst(world, player.x - Math.cos(player.velAngle) * 20, player.y - Math.sin(player.velAngle) * 20, 22, ['#ffd24a', '#ff9e2c', '#fff6cf']);
    return;
  }

  if (shot === 'drift') {
    ui.state = 'race';
    ui.countdownText = '';
    ui.cameraZoom = 1.18;
    world.time = 42.3;
    const base = track.L * 0.475;
    placeKartAround(player, track, base, -6);
    player.place = 1;
    player.item = 'SPARK';
    player.drifting = true;
    player.driftDir = 1;
    player.driftCharge = DRIFT_FULL;
    player.driftTier = 3;
    player.speed = 420;
    player.angle += 0.32;
    player.velAngle = player.angle - 0.26;
    player.boost = 0.35;
    player.boostMult = 1.45;
    player.lapStart = 18.0;
    player.bestLap = 24.1;
    const layout = [[-110, 12], [120, -14], [190, 14], [-185, -12], [245, 0], [-250, 16], [75, 20], [-65, -22], [150, -20]];
    for (let i = 1; i < world.karts.length; i++) {
      const [ds, lat] = layout[i - 1];
      placeKartAround(world.karts[i], track, base + ds, lat);
    }
    world.itemFlash = 0.6;
    world.floaters.push({ x: player.x, y: player.y - 58, text: 'ULTRA READY', color: '#ff5d7a', life: 1.3, maxLife: 1.3, size: 20 });
    sparkBurst(world, player.x, player.y, 36, ['#ff5d7a', '#ffd24a', '#ff8a3d', '#ffffff']);
    return;
  }

  if (shot === 'finish') {
    ui.state = 'finish';
    world.time = 83.42;
    const base = track.L * 3.02;
    placeKartAround(player, track, base, 0);
    player.finished = true;
    player.finishTime = 83.42;
    player.place = 1;
    player.lap = 4;
    player.bestLap = 26.81;
    player.lastLap = 27.14;
    player.item = 'TURBO';
    world.finishOrder = [0];
    for (let i = 1; i < world.karts.length; i++) {
      const k = world.karts[i];
      placeKartAround(k, track, base - i * 95, (i % 2 ? 12 : -12));
      k.finished = i < 4;
      k.finishTime = 83.42 + i * 2.15;
      k.place = i + 1;
      k.bestLap = 27.1 + i * 0.42;
    }
    const colors = [ITEMS.TURBO.color, ITEMS.SHIELD.color, ITEMS.OIL.color, ITEMS.SPARK.color, '#ffffff'];
    for (let i = 0; i < 90; i++) {
      world.particles.push({
        x: (i * 97 + 40) % W, y: (i * 53 + 20) % 300,
        vx: -30 + (i % 7) * 12, vy: 40 + (i % 5) * 18,
        life: 2, maxLife: 2, size: 3 + (i % 3), color: colors[i % colors.length], type: 'dot',
      });
    }
    world.floaters.push({ x: player.x, y: player.y - 56, text: '1ST PLACE!', color: '#ffd24a', life: 1.8, maxLife: 1.8, size: 24 });
    ui.results = world.karts
      .map((k) => ({ name: k.name, tag: k.tag, color: k.color, place: k.place, time: k.finished ? k.finishTime : 0, best: k.bestLap, isPlayer: k.isPlayer }))
      .sort((a, b) => a.place - b.place);
    ui.resultsLabel = formatTime(player.finishTime);
  }
}
