// Synthesised sound effects with WebAudio — no audio files, nothing fetched.
// Every sound is a few oscillators or a noise buffer shaped by an envelope.
let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = value ? 0 : 0.35;
}

export function isMuted() {
  return muted;
}

function tone(freqA, freqB, duration, type, volume) {
  if (!ctx || muted) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Audio is decoration; never break the game.
  }
}

function noiseBurst(duration, volume, cutoff) {
  if (!ctx || muted) return;
  try {
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  } catch {
    // Ignore.
  }
}

export function playThud(strength) {
  tone(140, 55, 0.12, 'sine', Math.min(0.5, 0.08 + strength * 0.012));
}

export function playClick() {
  tone(660, 520, 0.05, 'square', 0.08);
}

export function playPop() {
  tone(520, 90, 0.16, 'sine', 0.3);
  noiseBurst(0.08, 0.15, 3000);
}

export function playBoom() {
  noiseBurst(0.55, 0.7, 900);
  tone(110, 32, 0.5, 'sine', 0.55);
}

export function playCreak() {
  tone(180, 90, 0.18, 'sawtooth', 0.06);
}

export function playChime() {
  tone(880, 880, 0.12, 'sine', 0.16);
  setTimeout(() => tone(1320, 1320, 0.2, 'sine', 0.16), 90);
  setTimeout(() => tone(1760, 1760, 0.3, 'sine', 0.14), 180);
}

export function playPlace() {
  tone(300, 210, 0.07, 'triangle', 0.14);
}
