// 소리와 음악. 파일 없이 브라우저에서 합성한다.
let ctx, out, wet, noise, windA, windB, whistle, muted = false;
try {
  muted = localStorage.getItem('mute') === '1';
} catch {}

export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  try {
    localStorage.setItem('mute', v ? '1' : '0');
  } catch {}
  if (out) out.gain.setTargetAtTime(v ? 0 : 0.8, ctx.currentTime, 0.05);
}

export function start() {
  if (ctx) return void ctx.resume();
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 0.8;
  const squash = ctx.createDynamicsCompressor();
  squash.threshold.value = -14;
  squash.ratio.value = 5;
  out.connect(squash).connect(ctx.destination);

  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // 골짜기 울림
  const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const b = ir.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      low += (Math.random() * 2 - 1 - low) * (0.55 - t * 0.4);
      b[i] = low * (1 - t) ** 3.2;
    }
  }
  const verb = ctx.createConvolver();
  verb.buffer = ir;
  wet = ctx.createGain();
  wet.gain.value = 0.5;
  wet.connect(verb).connect(out);

  windA = windLayer(280, 0.9);
  windB = windLayer(620, 1.8);
  whistle = windLayer(1150, 24);
  nextNote = ctx.currentTime + 0.3;
  setInterval(compose, 180);
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
}

function windLayer(freq, q) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise;
  s.loop = true;
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  g.gain.value = 0;
  s.connect(f).connect(g).connect(out);
  s.start(0, Math.random() * 2);
  return { f, g };
}
let windAt = 0;
export function wind(gust, dark, high) {
  if (!ctx || ctx.currentTime < windAt) return;
  windAt = ctx.currentTime + 0.08;
  const t = ctx.currentTime, wob = Math.sin(t * 1.7) * 0.5 + Math.sin(t * 0.63) * 0.5;
  windA.g.gain.setTargetAtTime(0.05 + high * 0.06 + gust * 0.34, t, 0.25);
  windA.f.frequency.setTargetAtTime(250 + gust * 260 + wob * 50, t, 0.3);
  windB.g.gain.setTargetAtTime(gust * 0.22 + dark * 0.02, t, 0.2);
  windB.f.frequency.setTargetAtTime(560 + gust * 520 + wob * 120, t, 0.2);
  whistle.g.gain.setTargetAtTime(Math.max(0, gust - 0.45) * 0.7, t, 0.25);
  whistle.f.frequency.setTargetAtTime(980 + gust * 460 + wob * 170, t, 0.18);
}

// ── 재료 ─────────────────────────────────────────
function hiss(at, len, freq, vol, { type = 'bandpass', q = 0.8, to, echo = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.008, len / 4));
  g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  s.connect(f).connect(g);
  g.connect(out);
  if (echo) {
    const e = ctx.createGain();
    e.gain.value = echo;
    g.connect(e).connect(wet);
  }
  s.start(t, Math.random() * 2.5);
  s.stop(t + len + 0.02);
}
function tone(at, freq, len, vol, { type = 'sine', to, attack = 0.005, echo = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g);
  g.connect(out);
  if (echo) {
    const e = ctx.createGain();
    e.gain.value = echo;
    g.connect(e).connect(wet);
  }
  o.start(t);
  o.stop(t + len + 0.02);
}

// 가야금처럼 뜯는 줄 (Karplus-Strong)
const strings = new Map();
function pluck(at, midi, vol, bend = 0) {
  if (!ctx) return;
  if (!strings.has(midi)) {
    const sr = ctx.sampleRate, freq = 440 * 2 ** ((midi - 69) / 12), period = Math.round(sr / freq);
    const len = Math.round(sr * 2.4), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < period; i++) {
      prev += (Math.random() * 2 - 1 - prev) * 0.55;
      d[i] = prev;
    }
    for (let i = period; i < len; i++) d[i] = (d[i - period] + d[i - period + 1]) * 0.49825;
    for (let i = 0; i < 400; i++) d[len - 1 - i] *= i / 400;
    strings.set(midi, buf);
  }
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), g = ctx.createGain(), e = ctx.createGain();
  s.buffer = strings.get(midi);
  if (bend) {
    // 농현: 줄을 눌러 음을 흔든다
    s.playbackRate.setValueAtTime(1, t + 0.12);
    for (let i = 1; i <= 6; i++) s.playbackRate.linearRampToValueAtTime(1 + (i % 2 ? bend : 0), t + 0.12 + i * 0.09);
  }
  g.gain.value = vol;
  e.gain.value = 0.55;
  s.connect(g).connect(out);
  g.connect(e).connect(wet);
  s.start(t);
}
function pad(at, midis, len, vol) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  for (const m of midis)
    for (const det of [-5, 6]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.value = 440 * 2 ** ((m - 69) / 12);
      o.detune.value = det;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(260, t);
      f.frequency.linearRampToValueAtTime(620, t + len / 2);
      f.frequency.linearRampToValueAtTime(240, t + len);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + len * 0.4);
      g.gain.linearRampToValueAtTime(0, t + len);
      o.connect(f).connect(g);
      g.connect(wet);
      g.connect(out);
      o.start(t);
      o.stop(t + len);
    }
}
// 백련사 범종
function bell(vol) {
  for (const [k, v, l] of [[1, 1, 7], [2.02, 0.5, 5], [2.97, 0.34, 3.6], [4.1, 0.2, 2.4], [5.43, 0.12, 1.6]]) {
    tone(0, 98 * k, l, 0.3 * v * vol, { attack: 0.01, echo: 0.5 });
    tone(0, 98 * k + 1.3, l, 0.2 * v * vol, { attack: 0.01 }); // 맥놀이
  }
  hiss(0, 0.12, 300, 0.25 * vol, { echo: 0.4 });
}

// ── 음악: 장면에 따라 그 자리에서 짓는다 ─────────────────────
// 평조(솔라도레미)로 오르고, 해가 지면 계면조로 바뀐다.
const DAY = [55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79];
const NIGHT = [52, 55, 57, 60, 62, 64, 67, 69, 72, 76];
let mood = 'title', nextNote = 0, beat = 0, at = 4, warmNow = 100;
export function setMood(m, warm = 100) {
  mood = m;
  warmNow = warm;
}
function compose() {
  if (!ctx || ctx.state !== 'running') return;
  while (nextNote < ctx.currentTime + 0.4) {
    const t = Math.max(0, nextNote - ctx.currentTime);
    const day = mood !== 'night' && mood !== 'lose';
    const scale = day ? DAY : NIGHT;
    const len = { title: 0.36, forest: 0.29, stairs: 0.27, ridge: 0.31, summit: 0.42, night: 0.52, home: 0.3, end: 0.5, lose: 0.7 }[mood] ?? 0.32;
    const n = beat % 16;
    const dense = { title: 0.5, forest: 0.6, stairs: 0.62, ridge: 0.42, summit: 0.6, night: 0.24, home: 0.66, end: 0.34, lose: 0.18 }[mood] ?? 0.4;
    if (n % 4 === 0 || Math.random() < dense * (n % 2 ? 0.6 : 0.9)) {
      at += [-2, -1, -1, 1, 1, 2, 3][Math.floor(Math.random() * 7)];
      if (at > scale.length - 2) at -= 4;
      if (at < 1) at += 3;
      const long = n % 8 === 0;
      pluck(t, scale[at], (long ? 0.34 : 0.22) * (day ? 1 : 0.8), long || !day ? 0.014 : 0);
      if (n % 8 === 0 && mood !== 'lose') pluck(t + 0.02, scale[Math.max(0, at - 3)] - 12, 0.24);
      if (long && Math.random() < 0.4) pluck(t + len / 2, scale[at + 1], 0.13);
    }
    if (n === 0) {
      const chord = day ? [[43, 50, 59], [45, 52, 60], [40, 52, 59], [48, 55, 62]][Math.floor(beat / 16) % 4] : [[40, 47, 52], [41, 48, 52], [38, 45, 53]][Math.floor(beat / 16) % 3];
      pad(t, chord, len * 17, mood === 'ridge' || mood === 'summit' ? 0.026 : day ? 0.015 : 0.024);
    }
    // 장구 채편 흉내
    if ((mood === 'stairs' || mood === 'home') && [0, 3, 6, 10, 12].includes(n)) {
      hiss(t, 0.05, 2100, 0.05);
      if (n === 0) tone(t, 92, 0.2, 0.14, { to: 60 });
    }
    // 체온이 바닥이면 심장 소리
    if (warmNow < 32 && n % 4 === 0) {
      tone(t, 62, 0.16, 0.5, { to: 42 });
      tone(t + 0.19, 58, 0.16, 0.34, { to: 40 });
    }
    beat++;
    nextNote += len;
  }
}

// ── 일어난 일마다의 소리 ─────────────────────────────────
let side = 0;
export const play = {
  step(s) {
    side ^= 1;
    if (s.zone?.type === 'ice') return hiss(0, 0.05, 3600, s.has.crampon ? 0.2 : 0.08, { q: 3 });
    if (s.zone?.type === 'drift') return hiss(0, 0.17, 520, 0.24, { to: 260 });
    if (s.area === 'stairs') tone(0, side ? 190 : 170, 0.06, 0.12, { type: 'triangle', to: 120 });
    hiss(0, 0.05, 1500 + side * 260, 0.17, { q: 1.2 });
    hiss(0.035, 0.09, 2700 + Math.random() * 500, 0.1, { q: 0.9 });
    if (s.has.crampon) tone(0, 3100 + Math.random() * 400, 0.03, 0.012, { type: 'square' });
  },
  jump: () => { hiss(0, 0.14, 700, 0.12, { to: 1700 }); tone(0, 240, 0.12, 0.07, { type: 'triangle', to: 420 }); },
  land: () => { hiss(0, 0.13, 800, 0.3, { to: 380 }); tone(0, 110, 0.09, 0.2, { to: 62 }); },
  trip: () => { hiss(0, 0.2, 480, 0.5, { to: 180 }); tone(0, 150, 0.14, 0.32, { type: 'triangle', to: 60 }); tone(0.05, 820, 0.05, 0.05, { type: 'square' }); },
  fall: () => tone(0, 620, 0.3, 0.13, { type: 'triangle', to: 130 }),
  thud: () => { hiss(0, 0.34, 220, 0.9, { to: 90, echo: 0.4 }); tone(0, 95, 0.26, 0.6, { to: 36 }); },
  slip: () => hiss(0, 0.35, 2600, 0.34, { q: 6, to: 1500 }),
  grip: () => { for (let i = 0; i < 3; i++) hiss(i * 0.07, 0.04, 4200, 0.3, { q: 4 }); },
  crack: () => { for (let i = 0; i < 5; i++) hiss(i * 0.06 + Math.random() * 0.03, 0.05, 1500 + Math.random() * 1700, 0.55, { q: 5, echo: 0.2 }); },
  crumble: () => { hiss(0, 0.8, 420, 0.75, { to: 110, echo: 0.5 }); tone(0, 80, 0.5, 0.4, { to: 34 }); },
  dumpShake: () => { for (let i = 0; i < 7; i++) hiss(i * 0.1, 0.06, 2300 + Math.random() * 900, 0.36, { q: 2 }); tone(0, 210, 0.5, 0.1, { type: 'sawtooth', to: 170 }); },
  dumpFall: () => hiss(0, 0.24, 1700, 0.36, { to: 500 }),
  dumpLand: () => { hiss(0, 0.5, 380, 0.85, { to: 120, echo: 0.35 }); tone(0, 88, 0.3, 0.5, { to: 36 }); },
  gustWarn: () => { if (whistle) tone(0, 760, 1, 0.05, { to: 1320, attack: 0.5, echo: 0.6 }); },
  summit: () => { pad(0, [48, 55, 64, 67], 4, 0.05); [67, 72, 76, 79, 84].forEach((m, i) => pluck(i * 0.14, m, 0.4)); },
  photo: () => { hiss(0, 0.03, 5200, 0.34, { q: 1.5 }); hiss(0.07, 0.05, 3000, 0.26, { q: 1.5 }); },
  thermos: () => { [62, 67, 71].forEach((m, i) => pluck(i * 0.1, m, 0.28)); hiss(0, 0.6, 5200, 0.05); },
  phoneOn: () => tone(0, 1250, 0.07, 0.07, { type: 'triangle' }),
  phoneOff: () => { tone(0, 520, 0.12, 0.09, { type: 'triangle' }); tone(0.13, 330, 0.24, 0.09, { type: 'triangle' }); },
  dusk: () => bell(0.45),
  win: () => { bell(1); [60, 64, 67, 72, 76, 79].forEach((m, i) => pluck(0.25 + i * 0.13, m, 0.42)); },
  lose: () => { [64, 60, 57, 52].forEach((m, i) => pluck(i * 0.3, m, 0.36, 0.02)); tone(0, 70, 1.4, 0.3, { to: 34 }); },
  crow: () => { for (const t of [0, 0.22]) { tone(t, 620, 0.15, 0.035, { type: 'sawtooth', to: 430, echo: 0.8 }); hiss(t, 0.13, 1300, 0.07, { q: 3, echo: 0.5 }); } for (let i = 0; i < 6; i++) hiss(i * 0.07, 0.05, 700, 0.07); },
  hare: () => { for (let i = 0; i < 4; i++) hiss(i * 0.11, 0.05, 1500, 0.08); },
  pack: (i) => { pluck(0, DAY[Math.min(DAY.length - 1, 3 + i)], 0.34); hiss(0, 0.06, 1200, 0.1); },
  stamp: () => { tone(0, 130, 0.16, 0.7, { to: 48 }); hiss(0, 0.09, 900, 0.5); },
  tap: () => tone(0, 520, 0.05, 0.06, { type: 'triangle', to: 700 }),
  bell: (v) => bell(v),
};
