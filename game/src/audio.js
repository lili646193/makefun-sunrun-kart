// audio.js — five-piece WebAudio synth: engine, drift squeal, boost, pickup and spinout hit.
export function createAudio() {
  let ctx = null, master = null, engineOsc = null, engineGain = null;
  let driftOsc = null, driftGain = null;
  let muted = false, started = false;

  function unlock() {
    if (started) { if (ctx && ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(ctx.destination);

      // 1. Engine hum: low-passed sawtooth tracking kart speed.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 62;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 290;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;
      engineOsc.connect(lp); lp.connect(engineGain); engineGain.connect(master);
      engineOsc.start();

      // 2. Drift squeal: resonant bandpass tone that rises with charge tier.
      driftOsc = ctx.createOscillator();
      driftOsc.type = 'triangle';
      driftOsc.frequency.value = 640;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 5;
      driftGain = ctx.createGain();
      driftGain.gain.value = 0.0001;
      driftOsc.connect(bp); bp.connect(driftGain); driftGain.connect(master);
      driftOsc.start();
      started = true;
    } catch { ctx = null; }
  }

  function tone(freq, endFreq, dur, type, vol, delay = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  return {
    unlock,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    engine(speed, boosting) {
      if (!ctx || !engineOsc) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(58 + speed * 0.42 + (boosting ? 45 : 0), t, 0.06);
      engineGain.gain.setTargetAtTime(muted ? 0 : (0.018 + Math.min(0.045, speed / 5200)), t, 0.08);
    },
    setDrift(active, tier) {
      if (!ctx || !driftOsc) return;
      const t = ctx.currentTime;
      driftOsc.frequency.setTargetAtTime(540 + tier * 210, t, 0.05);
      driftGain.gain.setTargetAtTime(active && !muted ? 0.012 + tier * 0.005 : 0.0001, t, 0.05);
    },
    // 3. Boost whoosh: rising sweep + bright overtone.
    boost(tier = 1) {
      tone(180 + tier * 40, 760 + tier * 140, 0.34, 'sawtooth', 0.11);
      tone(420, 1180, 0.26, 'triangle', 0.06, 0.03);
    },
    // 4. Item tile pickup: a distinct three-note arpeggio per item type.
    pickup(kind = 'TURBO') {
      if (kind === 'TURBO') {
        tone(523, 523, 0.08, 'square', 0.075);
        tone(659, 659, 0.08, 'square', 0.075, 0.06);
        tone(1047, 1047, 0.16, 'square', 0.085, 0.12);
      } else if (kind === 'SHIELD') {
        tone(440, 660, 0.13, 'triangle', 0.09);
        tone(880, 880, 0.18, 'sine', 0.08, 0.08);
      } else if (kind === 'OIL') {
        tone(392, 294, 0.11, 'sawtooth', 0.08);
        tone(294, 196, 0.18, 'square', 0.075, 0.08);
      } else {
        tone(740, 990, 0.08, 'square', 0.075);
        tone(990, 1320, 0.14, 'square', 0.08, 0.07);
      }
    },
    slowHit() {
      tone(330, 92, 0.44, 'sawtooth', 0.11);
      tone(180, 70, 0.32, 'triangle', 0.08, 0.04);
    },
    // 5. Spinout hit: descending buzz + thud.
    hit() {
      tone(260, 62, 0.42, 'sawtooth', 0.13);
      tone(110, 44, 0.30, 'square', 0.08, 0.02);
    },
    shieldBreak() { tone(900, 240, 0.22, 'triangle', 0.09); },
    lap() {
      tone(587, 587, 0.12, 'triangle', 0.09);
      tone(784, 784, 0.18, 'triangle', 0.09, 0.10);
    },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.28, 'triangle', 0.10, i * 0.11));
    },
    count(go) { tone(go ? 880 : 440, go ? 880 : 440, go ? 0.22 : 0.10, 'square', 0.08); },
  };
}
