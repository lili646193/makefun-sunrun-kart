// Fixed-step loop, FX director, race flow and UI bindings for SUNRUN KART GRAND PRIX v3.
import { STEP, LAPS, KART_COUNT, ITEMS, TRACK_IDS } from './config.js';
import { loadTracks } from './tracks.js';
import { createKart, stepKart, resolveKartCollisions } from './physics.js';
import { aiInput } from './ai.js';
import { useItem, updateItems } from './items.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { renderWorld, drawCountdown } from './render.js';
import { drawHud, formatTime } from './hud.js';
import { applyShot } from './shots.js';

const tracks = loadTracks();
let canvas, ctx, audio, input, world, ui;
let last = 0, acc = 0;

export function makeWorld(trackId) {
  const track = tracks[trackId] || tracks.cinder;
  const karts = [];
  for (let i = 0; i < KART_COUNT; i++) karts.push(createKart(i, track));
  world = {
    track, karts, time: 0, particles: [], floaters: [], slicks: [], projectiles: [],
    finishOrder: [], itemFlash: 0, entitySeq: 0, camera: null, shot: null,
  };
  ui = {
    state: 'title', trackId: track.id, player: karts[0],
    countdown: 0, countdownText: '', countdownPulse: 0, lastCount: '',
    cameraZoom: 1, muted: audio ? audio.muted : false,
    frozen: false, results: [], resultsLabel: '', shot: null,
  };
  return world;
}

function syncOverlays() {
  if (!ui) return;
  document.getElementById('poster')?.classList.toggle('hidden', ui.state !== 'title');
  document.getElementById('finish')?.classList.toggle('hidden', ui.state !== 'finish');
  document.querySelectorAll('.track-btn').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.track === ui.trackId);
  });
  if (ui.state === 'finish') {
    const badge = document.getElementById('finishBadge');
    const p = ui.player;
    if (badge) badge.textContent = p.place === 1 ? '1ST PLACE' : `${p.place}${p.place === 2 ? 'ND' : p.place === 3 ? 'RD' : 'TH'} PLACE`;
    const t = document.getElementById('finishTrack');
    if (t) t.textContent = world.track.cfg.name;
    const ft = document.getElementById('finishTime');
    if (ft) ft.textContent = `TOTAL ${formatTime(p.finishTime || world.time)}`;
    const body = document.querySelector('#resultsTable tbody');
    if (body) {
      body.innerHTML = '';
      const rows = ui.results.length
        ? ui.results
        : world.karts.map((k) => ({ name: k.name, tag: k.tag, color: k.color, place: k.place, time: k.finishTime, best: k.bestLap, isPlayer: k.isPlayer })).sort((a, b) => a.place - b.place);
      for (const r of rows) {
        const tr = document.createElement('tr');
        if (r.isPlayer) tr.className = 'me';
        tr.innerHTML = `<td>${r.place}</td><td><span class="dot" style="background:${r.color}"></span>${r.name}</td><td>${r.tag}</td><td>${r.time ? formatTime(r.time) : '—'}</td><td>${r.best ? formatTime(r.best) : '—'}</td>`;
        body.appendChild(tr);
      }
    }
  }
}

export function startRace() {
  audio?.unlock();
  makeWorld(ui ? ui.trackId : 'cinder');
  ui.state = 'countdown';
  ui.countdown = 3.2;
  ui.countdownText = '3';
  ui.lastCount = '3';
  ui.countdownPulse = 1;
  ui.frozen = false;
  ui.cameraZoom = 1;
  syncOverlays();
}

export function goTitle() {
  makeWorld(ui ? ui.trackId : 'cinder');
  ui.state = 'title';
  ui.frozen = false;
  syncOverlays();
}

export function switchTrack(target) {
  let id = target;
  if (!id) {
    const i = TRACK_IDS.indexOf(ui ? ui.trackId : 'cinder');
    id = TRACK_IDS[(i + 1) % TRACK_IDS.length];
  }
  if (!tracks[id]) return;
  const wasTitle = ui && ui.state === 'title';
  makeWorld(id);
  syncOverlays();
  if (wasTitle) {
    ui.state = 'title';
    syncOverlays();
  } else {
    startRace();
  }
}

// ---- FX director ----
function floater(x, y, text, color = '#ffd24a', size = 18) {
  world.floaters.push({ x, y, text, color, size, life: 1.15, maxLife: 1.15 });
}

function burst(x, y, n, colors, speed = 130, type = 'dot') {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 7) * 0.19;
    const sp = speed * (0.35 + (i % 5) * 0.18);
    const life = 0.35 + (i % 5) * 0.12;
    world.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life, maxLife: life, size: 2 + (i % 3), color: colors[i % colors.length], type,
    });
  }
}

function fx(type, data = {}) {
  const kart = data.kart;
  if (type === 'driftTier') {
    const c = ['#fff', '#ffd24a', '#ff8a3d', '#ff5d7a'][data.tier];
    burst(kart.x, kart.y, 10, [c, '#fff6cf'], 100);
    if (kart.isPlayer) {
      floater(kart.x, kart.y - 46, `${['', 'MINI', 'SUPER', 'ULTRA'][data.tier]} READY`, c, 17);
      audio?.play('pickup', 'TURBO');
    }
  } else if (type === 'driftRelease') {
    burst(kart.x - Math.cos(kart.velAngle) * 16, kart.y - Math.sin(kart.velAngle) * 16, 14, ['#ffd24a', '#ff8a3d', '#fff6cf'], 120, 'streak');
    if (kart.isPlayer) {
      floater(kart.x, kart.y - 48, `${data.label} BOOST!`, '#ffd24a', 18);
      audio?.play('driftRelease', data.tier);
    }
  } else if (type === 'boostPad') {
    burst(kart.x, kart.y, 12, ['#ffd24a', '#fff6cf'], 120, 'streak');
    if (kart.isPlayer) { floater(kart.x, kart.y - 44, 'BOOST PAD', '#ffd24a', 15); audio?.play('boostPad'); }
  } else if (type === 'pickup') {
    const item = ITEMS[data.kind];
    burst(data.box.x, data.box.y, 20, [item.color, '#ffffff', '#ffd24a'], 150);
    if (kart.isPlayer) {
      floater(kart.x, kart.y - 52, `${item.glyph} ${item.label}`, item.color, 19);
      world.itemFlash = 0.85;
      audio?.play('pickup', data.kind);
    }
  } else if (type === 'itemUse') {
    const item = ITEMS[data.kind];
    burst(kart.x, kart.y, 12, [item.color, '#fff'], 100);
    if (kart.isPlayer) floater(kart.x, kart.y - 52, `${item.glyph} ${item.label}`, item.color, 16);
    audio?.play(data.kind === 'TURBO' ? 'boost' : data.kind === 'SHIELD' ? 'unlock' : data.kind === 'OIL' ? 'slowHit' : 'boost');
  } else if (type === 'slowHit') {
    burst(kart.x, kart.y, 16, ['#ff8a3d', '#ffd24a', '#8a3d1e'], 110);
    if (kart.isPlayer) { floater(kart.x, kart.y - 50, 'SLOWED!', '#ff8a3d', 18); audio?.play('slowHit'); }
  } else if (type === 'hit') {
    burst(kart.x, kart.y, 22, ['#ff5d7a', '#ffd24a', '#fff'], 170);
    if (kart.isPlayer) { floater(kart.x, kart.y - 52, 'SPINOUT!', '#ff5d7a', 19); audio?.play('hit'); }
  } else if (type === 'shieldBreak') {
    burst(kart.x, kart.y, 22, ['#5de6ff', '#ffffff'], 160);
    if (kart.isPlayer) { floater(kart.x, kart.y - 52, 'SHIELD BREAK', '#5de6ff', 17); audio?.play('shieldBreak'); }
  } else if (type === 'lap') {
    if (kart.isPlayer) {
      floater(kart.x, kart.y - 56, `LAP ${data.lap} / ${LAPS}`, '#ffd24a', 24);
      audio?.play('lap');
    }
  } else if (type === 'finish') {
    const colors = [ITEMS.TURBO.color, ITEMS.SHIELD.color, ITEMS.OIL.color, ITEMS.SPARK.color, '#fff'];
    for (let i = 0; i < 70; i++) {
      world.particles.push({
        x: kart.x + (Math.random() - 0.5) * 180, y: kart.y - 120 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 90, vy: 40 + Math.random() * 70,
        life: 1.8, maxLife: 1.8, size: 3 + (i % 3), color: colors[i % colors.length], type: 'dot',
      });
    }
    if (kart.isPlayer) {
      ui.results = world.karts.map((k) => ({ name: k.name, tag: k.tag, color: k.color, place: k.place, time: k.finishTime, best: k.bestLap, isPlayer: k.isPlayer })).sort((a, b) => a.place - b.place);
      ui.state = 'finish';
      floater(kart.x, kart.y - 60, 'FINISH!', '#ffd24a', 26);
      audio?.play('finish');
      syncOverlays();
    }
  } else if (type === 'shortcutEnter' || type === 'shortcutExit') {
    if (kart.isPlayer) floater(kart.x, kart.y - 48, world.track.shortcut.name, '#7be3e0', 15);
  } else if (type === 'bump') {
    if (data.a.isPlayer || data.b.isPlayer) audio?.play('bump');
  } else if (type === 'tileRespawn') {
    burst(data.box.x, data.box.y, 5, ['#fff', ITEMS[data.box.kind].color], 50);
  }
}

function updateFx(dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) { world.particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.97; p.vy *= 0.97;
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.life -= dt;
    f.y -= 30 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}

function ambientFx(dt) {
  const track = world.track;
  for (const k of world.karts) {
    const rearX = k.x - Math.cos(k.velAngle) * 16;
    const rearY = k.y - Math.sin(k.velAngle) * 16;
    if (k.drifting && k.speed > 160 && Math.random() < 0.75) {
      const color = ['#fff', '#ffd24a', '#ff8a3d', '#ff5d7a'][k.driftTier];
      world.particles.push({
        x: rearX + (Math.random() - 0.5) * 12, y: rearY + (Math.random() - 0.5) * 12,
        vx: -Math.cos(k.velAngle) * 60 + (Math.random() - 0.5) * 70,
        vy: -Math.sin(k.velAngle) * 60 + (Math.random() - 0.5) * 70,
        life: 0.32, maxLife: 0.32, size: 2 + Math.random() * 2, color, type: 'streak',
      });
    }
    if (k.boost > 0 && Math.random() < 0.7) {
      world.particles.push({
        x: rearX, y: rearY, vx: -Math.cos(k.velAngle) * 120 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(k.velAngle) * 120 + (Math.random() - 0.5) * 30,
        life: 0.28, maxLife: 0.28, size: 3 + Math.random() * 2,
        color: Math.random() < 0.5 ? '#ffd24a' : '#ff9e2c', type: 'dot',
      });
    }
    if (k.slow > 0 && Math.random() < 0.35) {
      world.particles.push({
        x: k.x + (Math.random() - 0.5) * 16, y: k.y + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 24, vy: 20 + Math.random() * 30,
        life: 0.4, maxLife: 0.4, size: 2.5, color: '#ff8a3d', type: 'dot',
      });
    }
    if (!k.onShortcut && Math.abs(k.lat) > track.cfg.width * 0.5 - 3 && k.speed > 120 && Math.random() < 0.35) {
      world.particles.push({
        x: rearX, y: rearY, vx: (Math.random() - 0.5) * 50, vy: (Math.random() - 0.5) * 50,
        life: 0.4, maxLife: 0.4, size: 3, color: track.cfg.palette.sand, type: 'dot',
      });
    }
  }
}

function updateRanks() {
  const ranked = [...world.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.place - b.place;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distance - a.distance;
  });
  ranked.forEach((k, i) => { k.place = i + 1; });
}

function tick(dt) {
  // Meta controls work in every state.
  if (input.consume('mute')) { ui.muted = audio.toggleMute(); if (ui.muted) audio.play('unlock'); }
  if (input.consume('zoom')) ui.cameraZoom = ui.cameraZoom > 1 ? 1 : 1.18;
  if (input.consume('track')) { switchTrack(); return; }
  if (input.consume('restart')) { startRace(); return; }
  if (input.consume('title')) { goTitle(); return; }
  if (input.consume('start') && (ui.state === 'title' || ui.state === 'finish')) { startRace(); return; }

  if (ui.frozen) return;

  if (ui.state === 'title') {
    world.time += dt;
    updateFx(dt);
    return;
  }
  if (ui.state === 'countdown') {
    world.time += dt;
    ui.countdown -= dt;
    ui.countdownPulse = ui.countdown - Math.floor(ui.countdown);
    const label = ui.countdown > 0 ? String(Math.ceil(Math.min(3, ui.countdown))) : 'GO!';
    ui.countdownText = label;
    if (label !== ui.lastCount) { ui.lastCount = label; audio?.play('count', label); }
    if (ui.countdown <= -0.45) { ui.state = 'race'; ui.countdownText = ''; }
    updateFx(dt);
    return;
  }

  world.time += dt;
  const pInput = input.playerInput(ui);
  for (const kart of world.karts) {
    let ctrl;
    if (kart.isPlayer) ctrl = pInput;
    else {
      ctrl = aiInput(world, kart, dt);
      if (ctrl.useItem) useItem(world, kart, fx);
    }
    if (kart.isPlayer && ctrl.useItem) useItem(world, kart, fx);
    stepKart(kart, ctrl, world.track, dt, world, fx);
  }
  resolveKartCollisions(world.karts, world.track, fx);
  updateItems(world, dt, fx);
  ambientFx(dt);
  updateRanks();
  updateFx(dt);
  audio?.update(ui.player.speed, ui.player.driftTier, ui.state === 'race');
}

function render() {
  renderWorld(ctx, world, ui);
  drawCountdown(ctx, world, ui);
  if (ui.state === 'race' || ui.state === 'countdown' || ui.state === 'finish') drawHud(ctx, world, ui);
}

function frame(now) {
  if (!last) last = now;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard++ < 6) { tick(STEP); acc -= STEP; }
  render();
  requestAnimationFrame(frame);
}

function bindUI() {
  document.getElementById('raceNow')?.addEventListener('click', startRace);
  document.getElementById('raceAgain')?.addEventListener('click', startRace);
  document.getElementById('nextCircuit')?.addEventListener('click', () => switchTrack());
  document.getElementById('toTitle')?.addEventListener('click', goTitle);
  document.querySelectorAll('.track-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTrack(btn.dataset.track));
  });
}

function boot() {
  canvas = document.getElementById('game');
  ctx = canvas.getContext('2d');
  audio = createAudio();
  input = createInput(canvas);
  makeWorld('cinder');
  const shot = new URLSearchParams(location.search).get('shot');
  const shotTracks = { title: 'cinder', race: 'aurora', drift: 'tidal', finish: 'cinder' };
  if (shot && shotTracks[shot]) {
    makeWorld(shotTracks[shot]);
    applyShot(world, shot, ui);
  }
  bindUI();
  syncOverlays();
  render();
  window.__shotReady = true;
  window.__sunrun = {
    get world() { return world; }, get ui() { return ui; },
    audio, input, startRace, goTitle, switchTrack, tracks,
  };
  requestAnimationFrame(frame);
}

boot();
