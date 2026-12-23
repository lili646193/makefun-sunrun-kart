// WebAudio synthesis: speed-mapped engine saw, drift triangle whistle, and event stingers.
const ARPEGGIOS = {
  TURBO: [523, 659, 880],
  SHIELD: [440, 587, 784],
  OIL: [330, 392, 494],
  SPARK: [587, 784, 1046],
};

export function createAudio() {
  let ctx = null;
  let master = null;
  let engine = null, engineGain = null;
  let whistle = null, whistleGain = null;
  let muted = false;

  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  } catch { ctx = null; }
  if (typeof window !== 'undefined') window.__audioCtx = ctx;

  function ensureGraph() {
    if (!ctx || master) return;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 62;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 520;
    engine.connect(engineFilter).connect(engineGain).connect(master);
    engine.start();
    whistle = ctx.createOscillator();
    whistle.type = 'triangle';
    whistle.frequency.value = 420;
    whistleGain = ctx.createGain();
    whistleGain.gain.value = 0;
    whistle.connect(whistleGain).connect(master);
    whistle.start();
  }
  ensureGraph();

  function tone(freq, dur, type = 'sine', vol = 0.16, slide = null, delay = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function play(name, arg) {
    if (!ctx || muted) return;
    switch (name) {
      case 'boost':
      case 'boostPad':
        tone(170, 0.34, 'sawtooth', 0.16, 720);
        tone(260, 0.28, 'triangle', 0.10, 960, 0.02);
        break;
      case 'pickup': {
        const notes = ARPEGGIOS[arg] || ARPEGGIOS.TURBO;
        notes.forEach((f, i) => tone(f, 0.16, 'triangle', 0.15, null, i * 0.055));
        break;
      }
      case 'slowHit':
        tone(270, 0.36, 'square', 0.13, 95);
        tone(190, 0.30, 'sine', 0.10, 70, 0.05);
        break;
      case 'hit':
        tone(210, 0.30, 'sawtooth', 0.18, 55);
        tone(110, 0.24, 'square', 0.12, 40, 0.03);
        break;
      case 'shieldBreak':
        tone(1240, 0.24, 'triangle', 0.16, 420);
        tone(880, 0.18, 'sine', 0.12, 260, 0.04);
        break;
      case 'lap':
        tone(659, 0.16, 'triangle', 0.16);
        tone(880, 0.24, 'triangle', 0.16, null, 0.11);
        break;
      case 'finish':
        [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.18, null, i * 0.11));
        break;
      case 'count':
        if (arg === 'GO') {
          tone(880, 0.30, 'triangle', 0.20);
          tone(1320, 0.24, 'sine', 0.12, null, 0.04);
        } else tone(440, 0.16, 'triangle', 0.16);
        break;
      case 'unlock':
        tone(660, 0.07, 'sine', 0.08);
        break;
      case 'bump':
        tone(130, 0.09, 'square', 0.07, 70);
        break;
      case 'driftRelease':
        tone(340 + (arg || 1) * 120, 0.20, 'triangle', 0.12, 760 + (arg || 1) * 180);
        break;
      default:
        break;
    }
  }

  function update(speed, driftTier, active) {
    if (!ctx || !engineGain) return;
    const t = ctx.currentTime;
    const rev = Math.min(1, Math.abs(speed) / 460);
    engine.frequency.setTargetAtTime(58 + rev * 190, t, 0.05);
    engineGain.gain.setTargetAtTime(active && !muted ? 0.035 + rev * 0.045 : 0, t, 0.08);
    const whistleOn = active && driftTier > 0 && !muted;
    whistle.frequency.setTargetAtTime(380 + driftTier * 190 + rev * 140, t, 0.04);
    whistleGain.gain.setTargetAtTime(whistleOn ? 0.028 + driftTier * 0.008 : 0, t, 0.06);
  }

  function toggleMute() {
    muted = !muted;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.02);
    return muted;
  }

  function unlock() {
    ensureGraph();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!muted) play('unlock');
    return !!ctx;
  }

  return { ctx, play, update, toggleMute, unlock, get muted() { return muted; } };
}
