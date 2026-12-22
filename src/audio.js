// Tiny Web Audio synth: sound effects + a looping public-domain "Jingle Bells".
let ctx = null;
let master = null;
let musicGain = null;
let sfxGain = null;
let musicOff = localStorage.getItem('npm-music-off') === '1';
const MUSIC_VOL = 0.16;
let musicTimer = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = musicOff ? 0 : MUSIC_VOL;
  musicGain.connect(master);
  sfxGain = ctx.createGain();
  sfxGain.gain.value = 0.7;
  sfxGain.connect(master);
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
}

export function isMusicOff() {
  return musicOff;
}

/** Turns ONLY the background music on/off. Sound effects always play. */
export function toggleMusic() {
  musicOff = !musicOff;
  localStorage.setItem('npm-music-off', musicOff ? '1' : '0');
  if (musicGain) musicGain.gain.setTargetAtTime(musicOff ? 0 : MUSIC_VOL, ctx.currentTime, 0.05);
  return musicOff;
}

function tone(freq, start, dur, { type = 'sine', vol = 0.3, dest = sfxGain, attack = 0.005, slideTo } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(dest);
  o.start(start);
  o.stop(start + dur + 0.05);
}

let noiseBuf = null;
function noise(start, dur, { vol = 0.3, filter = 'highpass', freq = 6000, q = 1, slideTo, dest = sfxGain } = {}) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, start);
  if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  s.connect(f).connect(g).connect(dest);
  s.start(start);
  s.stop(start + dur + 0.05);
}

function bell(t, vol = 0.12, dest = sfxGain) {
  noise(t, 0.12, { vol: vol * 1.4, freq: 7000, dest });
  tone(2637, t, 0.25, { vol: vol * 0.6, dest });
  tone(3520, t, 0.18, { vol: vol * 0.4, dest });
}

export const sfx = {
  jingle() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 6; i++) bell(t + i * 0.07 + Math.random() * 0.02, 0.1);
  },
  success() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.4, { type: 'triangle', vol: 0.25 }));
    for (let i = 0; i < 4; i++) bell(t + 0.3 + i * 0.06, 0.08);
  },
  bigWin() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const seq = [523, 659, 784, 1047, 784, 1047, 1319];
    seq.forEach((f, i) => tone(f, t + i * 0.12, 0.5, { type: 'triangle', vol: 0.25 }));
    for (let i = 0; i < 12; i++) bell(t + i * 0.08, 0.08);
  },
  wrong() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    tone(330, t, 0.15, { type: 'square', vol: 0.08 });
    tone(262, t + 0.13, 0.25, { type: 'square', vol: 0.08 });
  },
  click() {
    if (!ensure()) return;
    tone(880, ctx.currentTime, 0.06, { type: 'triangle', vol: 0.12 });
  },
  pop() {
    if (!ensure()) return;
    tone(500, ctx.currentTime, 0.12, { type: 'sine', vol: 0.2, slideTo: 1100 });
  },
  pickup() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    tone(1319, t, 0.15, { type: 'triangle', vol: 0.2 });
    tone(1760, t + 0.07, 0.3, { type: 'triangle', vol: 0.2 });
  },
  splash() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    noise(t, 0.08, { vol: 0.5, filter: 'bandpass', freq: 2500, q: 2 }); // crack
    noise(t + 0.1, 0.9, { vol: 0.5, filter: 'lowpass', freq: 3000, slideTo: 300 });
  },
  kick() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    tone(140, t, 0.15, { type: 'sine', vol: 0.5, slideTo: 50 });
    noise(t, 0.05, { vol: 0.3, filter: 'lowpass', freq: 1500 });
  },
  cheer() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    noise(t, 1.4, { vol: 0.25, filter: 'bandpass', freq: 1200, q: 0.6 });
    for (let i = 0; i < 8; i++) bell(t + i * 0.1, 0.07);
  },
  boom() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    noise(t, 0.9, { vol: 0.55, filter: 'lowpass', freq: 900, slideTo: 120 });
    tone(70, t, 0.6, { type: 'sine', vol: 0.4, slideTo: 35 });
    for (let i = 0; i < 6; i++) noise(t + 0.25 + Math.random() * 0.6, 0.05, { vol: 0.12, freq: 5000 }); // crackle
  },
  whistle() {
    if (!ensure()) return;
    tone(600, ctx.currentTime, 0.7, { type: 'sine', vol: 0.06, slideTo: 1800 });
  },
  door() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    noise(t, 1.6, { vol: 0.2, filter: 'lowpass', freq: 400 });
    tone(110, t, 1.5, { type: 'sawtooth', vol: 0.05, slideTo: 70 });
  },
  step() {
    if (!ensure()) return;
    noise(ctx.currentTime, 0.07, { vol: 0.06, filter: 'bandpass', freq: 900 + Math.random() * 300, q: 1.5 });
  },
};

// ── Music: Jingle Bells (public domain, J. Pierpont 1857) ────────────────────
const N = { C4: 262, D4: 294, E4: 330, F4: 349, G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, G3: 196, C3: 131, F3: 175, D3: 147 };
const MELODY = [
  ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2],
  ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', 0.5], ['E4', 4],
  ['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', 0.5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5],
  ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 2], ['G4', 2],
  ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2],
  ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', 0.5], ['E4', 4],
  ['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', 0.5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5],
  ['G4', 1], ['G4', 1], ['F4', 1], ['D4', 1], ['C4', 4],
];
// one bass note per bar (4 beats)
const BASS = ['C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'D3', 'G3', 'C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'G3', 'C3'];
const BEAT = 0.3;

function scheduleSong(t0) {
  let t = t0;
  for (const [n, d] of MELODY) {
    tone(N[n] * 2, t, d * BEAT * 0.9, { type: 'triangle', vol: 0.5, dest: musicGain });
    t += d * BEAT;
  }
  BASS.forEach((n, i) => {
    const bt = t0 + i * 4 * BEAT;
    tone(N[n], bt, BEAT * 1.6, { type: 'sine', vol: 0.6, dest: musicGain });
    tone(N[n] * 1.5, bt + 2 * BEAT, BEAT * 1.2, { type: 'sine', vol: 0.35, dest: musicGain });
    for (let b = 0; b < 4; b++) bell(bt + b * BEAT, 0.035, musicGain);
  });
  return t - t0;
}

export function startMusic() {
  if (!ensure() || musicTimer) return;
  const loop = () => {
    const len = scheduleSong(ctx.currentTime + 0.1);
    musicTimer = setTimeout(loop, (len + 6) * 1000); // pause between loops
  };
  loop();
}

export function stopMusic() {
  clearTimeout(musicTimer);
  musicTimer = null;
}
