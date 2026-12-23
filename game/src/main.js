// main.js — Sunrun Kart Grand Prix bootstrap, fixed-step loop, effects director and UI wiring.
import { W, H, STEP, LAPS, TRACKS, RIVALS, ITEMS, PLAYER_COLOR, PLAYER_ACCENT, PLAYER_NAME } from './config.js';
import { buildTrack } from './tracks.js';
import { createKart, snapKartToTrack, stepKart, resolveKartCollisions, applyBoost } from './physics.js';
import { aiInput } from './ai.js';
import { useItem, updateItems } from './items.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { renderWorld } from './render.js';
import { drawHud, formatTime } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudio();

let trackIndex = 0;
let seed = 90210;
let world = null;
let lastTime = 0, acc = 0, paused = false;

function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

function fmtRank(n) {
  return ['1ST', '2ND', '3RD'][n - 1] || `${n}TH`;
}

const fx = {
  rand,
  particle(kart, color, r, spread, speed) {
    const a = rand() * Math.PI * 2;
    world.particles.push({
      x: kart.x - Math.cos(kart.angle) * 11 + (rand() - 0.5) * spread,
      y: kart.y - Math.sin(kart.angle) * 11 + (rand() - 0.5) * spread,
      vx: Math.cos(a) * speed * rand() - Math.cos(kart.angle) * 22,
      vy: Math.sin(a) * speed * rand() - Math.sin(kart.angle) * 22,
      r, color, life: 0.35 + rand() * 0.35, maxLife: 0.7,
    });
    if (world.particles.length > 420) world.particles.splice(0, world.particles.length - 420);
  },
  driftSpark(kart) {
    const col = kart.tier >= 3 ? '#ff4df0' : (kart.tier === 2 ? '#ffb83c' : '#62d8ff');
    this.particle(kart, col, 3.2 + kart.tier * 0.9, 12, 115);
  },
  dust(kart) { this.particle(kart, '#f4d8a8', 4, 10, 35); },
  flame(kart) { this.particle(kart, rand() < 0.5 ? '#ff7a2c' : '#ffe98a', 3.8, 6, 60); },
  confetti(kart) {
    const colors = ['#ffd24a', '#7be3e0', '#ff4d6d', '#b98cff', '#ffffff'];
    world.particles.push({
      x: kart.x + (rand() - 0.5) * 260, y: kart.y - 120 - rand() * 160,
      vx: (rand() - 0.5) * 65, vy: 40 + rand() * 80,
      r: 4 + rand() * 3, color: colors[Math.floor(rand() * colors.length)],
      life: 2.5 + rand(), maxLife: 3.5,
    });
  },
  floater(kart, text, color, size = 18) {
    world.floaters.push({ x: kart.x, y: kart.y - 38, text, color, size, life: 1.15, maxLife: 1.15 });
  },
  driftTier(kart, tier) {
    if (!kart.isPlayer) return;
    const names = ['', 'MINI', 'SUPER', 'ULTRA'];
    this.floater(kart, `${names[tier]} CHARGE`, tier === 3 ? '#ff4df0' : (tier === 2 ? '#ffb83c' : '#62d8ff'), 17);
  },
  driftRelease(kart, d) {
    if (kart.isPlayer) {
      audio.boost(d.boost >= 1.5 ? 3 : d.boost >= 1 ? 2 : 1);
      this.floater(kart, `${d.name} BOOST!`, d.color, 22);
    }
    for (let i = 0; i < 8; i++) this.flame(kart);
  },
  boost(kart, power) { if (kart.isPlayer) audio.boost(power >= 1.5 ? 3 : 2); },
  pad(kart) { if (kart.isPlayer) { audio.boost(2); this.floater(kart, 'BOOST PAD', '#ffd24a', 18); } },
  pickup(kart, item, box) {
    const it = ITEMS[item] || ITEMS.TURBO;
    if (kart.isPlayer) {
      audio.pickup(item);
      this.floater(kart, `${it.glyph} ${it.label}`, it.color, 20);
      world.itemFlash = 0.6;
    }
    // Burst of matching-colour sparks at the tile for immediate visual feedback.
    const bx = box ? box.x : kart.x, by = box ? box.y : kart.y;
    for (let i = 0; i < 14; i++) {
      world.particles.push({
        x: bx + (rand() - 0.5) * 16,
        y: by + (rand() - 0.5) * 16,
        vx: (rand() - 0.5) * 200,
        vy: (rand() - 0.5) * 200,
        r: 2.4 + rand() * 3,
        color: i % 3 === 0 ? '#ffffff' : it.color,
        life: 0.32 + rand() * 0.30, maxLife: 0.62,
      });
    }
  },
  itemUse(kart, kind) {
    if (kart.isPlayer) audio.boost(1);
    if (kind === 'SHIELD') this.floater(kart, 'SHIELD UP', '#5de6ff', 17);
    if (kind === 'OIL') this.floater(kart, 'SLOW TRAP', '#ff8a3d', 17);
    if (kind === 'SPARK') this.floater(kart, 'SPARK SHOT', '#ff5d7a', 17);
  },
  slowHit(kart) {
    if (kart.isPlayer) { audio.slowHit(); this.floater(kart, 'SLOWED!', '#ff8a3d', 20); }
    for (let i = 0; i < 9; i++) this.particle(kart, '#ff8a3d', 3.4, 16, 95);
  },
  slowDrip(kart) { this.particle(kart, '#ff8a3d', 2.8, 12, 28); },
  spinout(kart) {
    if (kart.isPlayer) { audio.hit(); this.floater(kart, 'SPINOUT!', '#ff5d7a', 21); }
    for (let i = 0; i < 10; i++) this.particle(kart, '#ff8c5a', 3.5, 18, 110);
  },
  shieldBreak(kart) {
    if (kart.isPlayer) { audio.shieldBreak(); this.floater(kart, 'BLOCKED!', '#5de6ff', 19); }
  },
  bump(a, b) {
    if (a.isPlayer || b.isPlayer) audio.shieldBreak();
  },
  sparkTrail(p) {
    world.particles.push({
      x: p.x, y: p.y, vx: 0, vy: 0, r: 3, color: '#ff8ca0',
      life: 0.18, maxLife: 0.18,
    });
  },
  lap(kart, lap) {
    if (kart.isPlayer) {
      audio.lap();
      this.floater(kart, lap === LAPS ? 'FINAL LAP!' : `LAP ${lap}/${LAPS}`, '#7be3e0', 22);
    }
  },
  finish(kart) {
    if (kart.isPlayer) {
      audio.finish();
      for (let i = 0; i < 45; i++) this.confetti(kart);
      world.phase = 'finish';
      ui.showFinish(true);
      ui.fillResults(world);
    }
  },
};

const ui = {
  showTitle(show) {
    document.getElementById('titleOverlay').classList.toggle('hidden', !show);
  },
  showFinish(show) {
    document.getElementById('finishOverlay').classList.toggle('hidden', !show);
  },
  fillResults(w) {
    const sorted = [...w.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    const rank = sorted.findIndex(k => k.isPlayer) + 1;
    document.getElementById('finishBadge').textContent = `${fmtRank(rank)} PLACE`;
    document.getElementById('finishSub').textContent = `${w.track.spec.name} · ${LAPS} LAPS`;
    document.getElementById('finishTime').textContent = formatTime(w.player.finishTime ?? w.raceTime);
    const table = document.getElementById('resultTable');
    table.innerHTML = sorted.map((k, i) => {
      const t = k.finished ? formatTime(k.finishTime) : (k.isPlayer ? formatTime(w.raceTime) : '+ ' + Math.round((sorted[0].progress - k.progress) / 10) + 'm');
      return `<tr class="${k.isPlayer ? 'you' : ''}"><td>${i + 1}</td><td><span class="swatch" style="background:${k.color}"></span>${k.name}</td><td>${t}</td></tr>`;
    }).join('');
  },
  syncTrackButtons() {
    for (let i = 1; i <= TRACKS.length; i++) {
      const b = document.getElementById(`btnTrack${i}`);
      if (b) b.classList.toggle('active', trackIndex === i - 1);
    }
  },
};

function makeWorld() {
  const track = buildTrack(TRACKS[trackIndex]);
  // Player starts P7 on the grid; the nine rivals occupy the other nine slots.
  const gridOrder = [0, 1, 2, 3, 4, 5, null, 6, 7, 8];
  const karts = [];
  let ri = 0;
  for (let i = 0; i < gridOrder.length; i++) {
    const slot = track.grid[i];
    const spec = gridOrder[i] === null
      ? { name: PLAYER_NAME, color: PLAYER_COLOR, accent: PLAYER_ACCENT, tier: 'YOU', skill: 1, line: 0, aggression: 0, isPlayer: true }
      : { ...RIVALS[ri++], isPlayer: false };
    const kart = createKart(spec, slot, track, i);
    snapKartToTrack(kart, track);
    karts.push(kart);
  }
  seed = 90210 + trackIndex * 7;
  return {
    track, karts, player: karts.find(k => k.isPlayer),
    phase: 'title', countdown: 3, raceTime: 0,
    particles: [], floaters: [], projectiles: [], slicks: [],
    itemFlash: 0, cameraZoom: 1, shot: null,
    rand, fx, useItem(k) { return useItem(k, world); },
  };
}

function startRace() {
  audio.unlock();
  world = makeWorld();
  world.phase = 'countdown';
  world.countdown = 3;
  ui.showTitle(false);
  ui.showFinish(false);
  lastCountdown = 4;
}

function goTitle() {
  world = makeWorld();
  world.phase = 'title';
  ui.showFinish(false);
  ui.showTitle(true);
}

function switchTrack() {
  trackIndex = (trackIndex + 1) % TRACKS.length;
  ui.syncTrackButtons();
  if (world.phase === 'title') goTitle(); else startRace();
}

let lastCountdown = 4;

const input = createInput(canvas, {
  unlock: () => audio.unlock(),
  start: () => {
    if (world.phase === 'title' || world.phase === 'finish') startRace();
  },
  restart: () => startRace(),
  title: () => goTitle(),
  mute: () => audio.toggleMute(),
  nextTrack: () => switchTrack(),
  camera: () => { world.cameraZoom = world.cameraZoom === 1 ? 1.3 : 1; },
  useItem: () => {
    if (world.phase === 'race' && world.player) useItem(world.player, world);
  },
});

document.getElementById('btnStart').addEventListener('click', () => startRace());
document.getElementById('btnAgain').addEventListener('click', () => startRace());
document.getElementById('btnTitle').addEventListener('click', () => goTitle());
document.getElementById('btnNext').addEventListener('click', () => switchTrack());
document.getElementById('btnTrack1').addEventListener('click', () => { trackIndex = 0; ui.syncTrackButtons(); goTitle(); });
document.getElementById('btnTrack2').addEventListener('click', () => { trackIndex = 1; ui.syncTrackButtons(); goTitle(); });
document.getElementById('btnTrack3').addEventListener('click', () => { trackIndex = 2; ui.syncTrackButtons(); goTitle(); });

function step(dt) {
  input.tick(dt);
  if (world.phase === 'countdown') {
    world.countdown -= dt;
    const n = Math.ceil(3 - world.countdown);
    if (n < lastCountdown) { audio.count(n <= 0); lastCountdown = n; }
    if (world.countdown <= 0) { world.phase = 'race'; world.raceTime = 0; for (const k of world.karts) k.lapStart = 0; }
    audio.engine(0, false);
    return;
  }
  if (world.phase !== 'race') {
    audio.engine(0, false);
    audio.setDrift(false, 0);
    return;
  }

  world.raceTime += dt;
  world.itemFlash = Math.max(0, world.itemFlash - dt);
  const drv = input.drive(world.player);
  stepKart(world.player, drv, world.track, dt, fx, world.raceTime);
  for (const k of world.karts) {
    if (k.isPlayer) continue;
    stepKart(k, aiInput(k, world.track, world.player, world.raceTime, dt, world), world.track, dt, fx, world.raceTime);
  }
  resolveKartCollisions(world.karts, fx);
  updateItems(world, dt);

  audio.engine(world.player.speed, world.player.boost > 0);
  audio.setDrift(world.player.drifting, world.player.tier);

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const q = world.particles[i];
    q.x += q.vx * dt; q.y += q.vy * dt;
    q.vx *= 0.95; q.vy *= 0.95;
    q.life -= dt;
    if (q.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.y -= 28 * dt; f.life -= dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}

function draw() {
  const opts = { zoom: world.cameraZoom, focus: world.player, titleMode: world.phase === 'title' };
  renderWorld(ctx, world, opts);
  if (world.phase !== 'title') drawHud(ctx, world, { muted: audio.muted, zoom: world.cameraZoom > 1 });
  else if (world.shot === 'title') {
    // Subtle vignette keeps the title poster crisp while showing the real grid.
    const v = ctx.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, 'rgba(15,14,32,0.55)');
    v.addColorStop(0.42, 'rgba(15,14,32,0.05)');
    v.addColorStop(1, 'rgba(15,14,32,0.65)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }
}

function frame(now) {
  if (paused) return;
  if (!lastTime) lastTime = now;
  const dt = Math.min(0.06, (now - lastTime) / 1000);
  lastTime = now;
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 5) { step(STEP); acc -= STEP; n++; }
  draw();
  requestAnimationFrame(frame);
}

// Boot.
const shot = new URLSearchParams(location.search).get('shot');
// Each reproducible shot showcases a different circuit so all three are visible in the dossier.
const SHOT_TRACK = { title: 0, race: 2, drift: 1, finish: 0 };
if (shot && Object.prototype.hasOwnProperty.call(SHOT_TRACK, shot)) trackIndex = SHOT_TRACK[shot];
world = makeWorld();
Object.defineProperty(window, '__world', { get: () => world });
ui.syncTrackButtons();
if (shot && ['title', 'race', 'drift', 'finish'].includes(shot)) {
  applyShot(world, shot, ui);
  paused = true;
  draw();
  window.__shotReady = true;
} else {
  ui.showTitle(true);
  draw();
  requestAnimationFrame(frame);
}
