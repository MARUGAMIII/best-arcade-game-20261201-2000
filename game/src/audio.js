// audio.js — every sound in EMBERDRIFT is synthesised live with WebAudio:
// no audio files, no network, just oscillators and filtered noise shaped into
// blips, booms and a quiet bass pulse that keeps the run moving. The context
// is created on the first user gesture (browsers require that); until then
// every call is a safe no-op. M toggles mute.

let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

// A small minor-key bass line that loops under the action.
const BASS_LINE = [55, 0, 55, 65.41, 49, 0, 58.27, 73.42];
const BASS_STEP_SECONDS = 0.21;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startMusic();
  } catch {
    ctx = null;
  }
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
  return muted;
}

function tone(freq, seconds, type, volume, slideTo) {
  if (!ctx || !master || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + seconds);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

function noise(seconds, volume, filterFreq) {
  if (!ctx || !master || muted) return;
  const t0 = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

function startMusic() {
  if (musicTimer || !ctx) return;
  musicTimer = window.setInterval(() => {
    if (muted || !ctx) return;
    const note = BASS_LINE[musicStep % BASS_LINE.length];
    musicStep++;
    if (note > 0) tone(note, BASS_STEP_SECONDS * 1.8, 'triangle', 0.10);
    if (musicStep % 8 === 4) tone(220, 0.4, 'sine', 0.04, 330);
  }, BASS_STEP_SECONDS * 1000);
}

export function playShoot() {
  tone(880, 0.09, 'square', 0.05, 320);
}

export function playExplosion(big) {
  noise(big ? 0.5 : 0.28, big ? 0.35 : 0.2, big ? 900 : 1600);
  tone(big ? 160 : 220, big ? 0.45 : 0.25, 'sawtooth', 0.16, 40);
}

export function playPickup(combo) {
  const base = 660 + Math.min(combo, 8) * 55;
  tone(base, 0.12, 'sine', 0.12);
  tone(base * 1.5, 0.16, 'sine', 0.09);
}

export function playHit() {
  tone(140, 0.35, 'sawtooth', 0.22, 50);
  noise(0.3, 0.25, 700);
}

export function playPowerup() {
  tone(523, 0.12, 'sine', 0.12);
  tone(659, 0.12, 'sine', 0.12);
  tone(784, 0.22, 'sine', 0.12);
}

export function playWaveClear() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((f, i) => window.setTimeout(() => tone(f, 0.25, 'triangle', 0.12), i * 90));
}

export function playDash() {
  noise(0.14, 0.12, 3200);
}

export function playBossRoar() {
  tone(70, 0.9, 'sawtooth', 0.22, 38);
  noise(0.8, 0.18, 500);
}

export function playGameOver() {
  const notes = [392, 330, 262, 196];
  notes.forEach((f, i) => window.setTimeout(() => tone(f, 0.4, 'triangle', 0.14), i * 220));
}

export function playExtraLife() {
  const notes = [784, 988, 1175, 1568];
  notes.forEach((f, i) => window.setTimeout(() => tone(f, 0.2, 'sine', 0.12), i * 80));
}
