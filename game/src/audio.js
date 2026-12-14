// Synthesized WebAudio: no audio files, everything is oscillators + noise.
let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startAmbience();
}

export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }

function tone(freq, dur, type = 'sine', gain = 0.18, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain = 0.2, cutoff = 900, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = cutoff;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

function startAmbience() {
  // Gentle lapping water: looped filtered noise with a slow LFO on gain.
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; data[i] = last * 3.2; }
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.14;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start(); lfo.start();
}

export const sfx = {
  cast() { noiseBurst(0.28, 0.10, 2400); tone(660, 0.22, 'sine', 0.05, 1180); },
  splash(big = false) { noiseBurst(big ? 0.5 : 0.3, big ? 0.3 : 0.18, 750); tone(210, 0.18, 'sine', 0.08, 90); },
  plip() { tone(880, 0.09, 'sine', 0.10, 1320); },
  bite() { tone(1180, 0.1, 'triangle', 0.16); tone(1560, 0.14, 'triangle', 0.16, null, 0.09); },
  hook() { tone(520, 0.12, 'square', 0.07, 780); noiseBurst(0.15, 0.12, 1600); },
  reelTick() { tone(1900, 0.03, 'square', 0.025); },
  strain() { tone(140, 0.16, 'sawtooth', 0.06, 110); },
  snap() { noiseBurst(0.12, 0.28, 3200); tone(1500, 0.25, 'sine', 0.1, 300); },
  caught(rare) {
    const notes = rare ? [523, 659, 784, 1046, 1318] : [523, 659, 784];
    notes.forEach((n, i) => tone(n, 0.34, 'triangle', 0.16, null, i * 0.11));
  },
  coin() { tone(1568, 0.09, 'square', 0.06); tone(2093, 0.2, 'square', 0.06, null, 0.07); },
  buy() { tone(784, 0.12, 'triangle', 0.14); tone(1175, 0.22, 'triangle', 0.14, null, 0.1); },
  deny() { tone(196, 0.2, 'square', 0.08, 147); },
  dayEnd() { [392, 494, 587, 784].forEach((n, i) => tone(n, 0.5, 'triangle', 0.13, null, i * 0.16)); },
};
