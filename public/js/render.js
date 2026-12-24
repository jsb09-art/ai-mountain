// 화면 그리기. 작은 캔버스에 찍고 정수 배로 키운다.
import { rng, heightAt, gapAt, lightRadius, altitudeAt, zoneAt, dumpAt, DUMP, SPOTS, LEN, START_X } from './sim.js';
import * as art from './sprites.js';

const { canvas, bayer } = art;
const FONT = '12px Galmuri11, sans-serif';
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const u32 = (c, a = 255) => ((a << 24) | ((c[2] & 255) << 16) | ((c[1] & 255) << 8) | (c[0] & 255)) >>> 0;

// 시각마다의 색: 하늘 위, 가운데, 지평선, 해, 땅에 닿는 빛, 산 그늘, 산의 눈
const TIMES = [
  [14 * 60 + 30, '#5b93bd', '#9ccadb', '#e6f1ee', '#fff8df', '#ffffff', '#6f93a8', '#f4fafb'],
  [15 * 60 + 50, '#5f8fb4', '#aecbd2', '#f5e9cd', '#fff0b8', '#fff6e4', '#7590a4', '#fbf3e4'],
  [16 * 60 + 45, '#41629a', '#c8a09a', '#ffc27c', '#ffe09a', '#ffe6d2', '#64709a', '#ffdcc0'],
  [17 * 60 + 15, '#2f3f74', '#9c6478', '#ff9457', '#ffa45c', '#dfa8a6', '#474a7a', '#f4a88c'],
  [17 * 60 + 35, '#17214a', '#43406c', '#b0625f', '#ff8a50', '#7a72a4', '#2d3058', '#8d7290'],
  [18 * 60, '#0a1130', '#17224a', '#33406a', '#ff8a50', '#4a5a94', '#141b3c', '#4c5a86'],
  [24 * 60, '#080e28', '#121c40', '#26335c', '#ff8a50', '#445590', '#10173a', '#445280'],
].map(([t, ...c]) => [t, ...c.map(hex)]);
export function paletteAt(clock) {
  let i = 0;
  while (i < TIMES.length - 2 && clock > TIMES[i + 1][0]) i++;
  const a = TIMES[i], b = TIMES[i + 1], t = clamp((clock - a[0]) / (b[0] - a[0]));
  const [top, mid, low, sun, amb, shade, snow] = [1, 2, 3, 4, 5, 6, 7].map((k) => mix(a[k], b[k], t));
  return { top, mid, low, sun, amb, shade, snow };
}

function noise(seed) {
  const r = rng(seed), table = Float32Array.from({ length: 512 }, r);
  const at = (x) => {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return table[i & 511] * (1 - u) + table[(i + 1) & 511] * u;
  };
  const at2 = (x, y) => {
    const j = Math.floor(y), f = y - j, u = f * f * (3 - 2 * f);
    return at(x + j * 57.3) * (1 - u) + at(x + (j + 1) * 57.3) * u;
  };
  return { at, at2, fbm: (x) => at(x) * 0.55 + at(x * 2.1 + 9) * 0.28 + at(x * 4.3 + 31) * 0.17 };
}

// 앞으로 길게, 뒤로 짧게 퍼지는 불빛. 점묘로 여섯 단계.
function beam(R, back, power = 1) {
  const [c, g] = canvas(R * 2, R * 2);
  const img = g.createImageData(R * 2, R * 2), d = new Uint32Array(img.data.buffer);
  for (let y = 0; y < R * 2; y++)
    for (let x = 0; x < R * 2; x++) {
      const dx = x - R, dy = (y - R) * 1.12, r = Math.hypot(dx, dy) || 1;
      const reach = R * (back + (1 - back) * clamp(dx / r) ** 0.8);
      const v = clamp(1.25 * (1 - r / reach)) ** 0.8 * power * 6;
      const q = Math.min(6, Math.floor(v + bayer(x, y))) / 6;
      if (q > 0) d[y * R * 2 + x] = u32([255, 255, 255], Math.round(q * 255));
    }
  g.putImageData(img, 0, 0);
  return c;
}
function tinted(src, color) {
  const [c, g] = canvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

export function createView(el, trail, seed) {
  const main = el.getContext('2d', { alpha: false });
  const N = noise(seed ^ 0x2f1), M = noise(seed ^ 0x77a);
  const rnd = rng(seed ^ 0x51ed);
  let W = 0, H = 0, S = 1, hor = 0;
  let layer, lg, light, ig, shade, sg, veil, frost, fg, sky, skyG, stars;
  let mounts = [], mist = null, painted = -1e9, pal = paletteAt(14 * 60), turn = 0, frostLevel = -1;
  const cam = { x: 0, y: 0, ready: false };
  const look = { land: 0, photo: 0, snow: 0, down: 0 };
  let sunX = 0.74, shake = 0, flash = 0, reveal = 0, wasGround = true, breathAt = 0, shoot = null, snap = null;
  const bits = [], falling = [], mounds = new Set();

  // ── 한 번만 만드는 것들 ──────────────────────────────
  const firs = [46, 56, 66, 76, 88].map((h, i) => art.firTree(seed + i, h));
  const smallFirs = [20, 27, 34].map((h, i) => art.firTree(seed + 40 + i, h));
  const bares = [58, 70, 82].map((h, i) => art.bareTree(seed + 60 + i, h));
  const rimes = [44, 54, 64, 72].map((h, i) => art.rimeTree(seed + 80 + i, h));
  const arch = [art.rimeTree(seed + 91, 86, -1), art.rimeTree(seed + 97, 86, 1)];
  const prop = { temple: art.temple(), lamp: art.stoneLamp(), icefall: art.icefall(seed), stone: art.summitStone(), cairn: art.cairn(seed), post: art.cameraPost() };
  const blocks = Object.fromEntries(['forest', 'stairs', 'ridge'].map((k) => [k, art.block(k)]));
  const beams = { lantern: beam(128, 0.42), phone: beam(66, 0.6), none: beam(32, 1, 0.8), lamp: beam(44, 1) };
  const glow = {
    lantern: tinted(beams.lantern, 'rgb(255,214,140)'), phone: tinted(beams.phone, 'rgb(205,224,255)'),
    none: tinted(beams.none, 'rgb(70,84,130)'), lamp: tinted(beams.lamp, 'rgb(255,178,92)'),
  };
  const near = (x, r) => trail.things.some((t) => x > t.x - r && x < t.x2 + r);

  const trees = [];
  for (let x = -150; x < LEN + 420; x += 15 + rnd() * 34) {
    const zone = zoneAt(x), r = rnd();
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const sprite = zone === 'forest' ? (r < 0.62 ? pick(firs) : pick(bares)) : zone === 'stairs' ? (r < 0.45 ? pick(firs.slice(0, 3)) : r < 0.7 ? pick(bares) : pick(rimes)) : pick(rimes);
    if (zone === 'ridge' && rnd() < 0.35) continue;
    if (gapAt(trail, x) || trail.pits.some((p) => x > p.x - 10 && x < p.x2 + 10)) continue;
    if (trail.things.some((t) => t.type === 'dump' && Math.abs(t.x + 4 - x) < 34)) continue;
    if ((x > -70 && x < START_X + 72) || (x > LEN - 60 && x < LEN + 80) || SPOTS.some((p) => Math.abs(p.x - x) < (p.key === 'stars' ? 90 : 62))) continue;
    trees.push({ x: Math.round(x), sprite, sink: 3 + Math.floor(rnd() * 5) });
  }
  const hillTrees = Array.from({ length: 170 }, (_, i) => ({ x: i * 13 + rnd() * 9, k: Math.floor(rnd() * 3), sink: 2 + Math.floor(rnd() * 8) }));

  const sleepers = [];
  for (const kind of ['squirrel', 'badger', 'frog', 'snake', 'squirrel', 'badger']) {
    for (let k = 0; k < 40; k++) {
      const x = Math.round(START_X + 60 + rnd() * (kind === 'frog' || kind === 'snake' ? 760 : 1500));
      if (trail.pits.some((p) => x > p.x - 34 && x < p.x2 + 34) || sleepers.some((q) => Math.abs(q.x - x) < 170)) continue;
      sleepers.push({ x, kind, d: 34 + Math.floor(rnd() * 12) });
      break;
    }
  }
  const wild = [];
  for (let x = START_X + 210; x < LEN - 60; x += 240 + rnd() * 160) {
    let q = Math.round(x);
    while (near(q, 26)) q += 9;
    wild.push({ kind: q > START_X + 1500 && rnd() < 0.6 ? 'hare' : 'crow', x: q, y: heightAt(trail, q), home: q, vx: 0, vy: 0, gone: false });
  }
  const signs = [500, 1000, 1500, 2000].map((d) => {
    let x = START_X + d;
    while (near(x, 24) || SPOTS.some((p) => Math.abs(p.x - x) < 90)) x += 8;
    return { x, up: ((LEN - x) / 1000).toFixed(1), down: ((x - START_X) / 1000).toFixed(1) };
  });
  const ribbons = trail.pits.flatMap((p) => [{ x: p.x - 17, side: -1 }, { x: p.x2 + 17, side: 1 }]);

  const chunks = bakeGround();

  // 땅 단면: 눈 → 언 흙 → 바위. 땅속에는 겨울잠 자는 동물이 있다.
  function bakeGround() {
    const C = 256, DEPTH = 330, out = [];
    const soils = {
      forest: ['#7a6156', '#64504b', '#4f3f42', '#3a3038', '#262331'], stairs: ['#75727a', '#5e5a68', '#494656', '#373547', '#262331'],
      ridge: ['#8290a2', '#667085', '#4e566c', '#3a4058', '#262331'],
    };
    for (const k in soils) soils[k] = soils[k].map((h) => u32(hex(h)));
    const white = u32(hex('#ffffff')), snow = u32(hex('#eef6f8')), snow2 = u32(hex('#cfdfe8')), edge = u32(hex('#9fb5c6'));
    const wallA = u32(hex('#343850')), wallB = u32(hex('#22243a')), wallC = u32(hex('#14152a')), rim = u32(hex('#5d6880'));
    for (let x0 = -512; x0 < LEN + 690; x0 += C) {
      let lo = 1e9, hi = -1e9;
      for (let i = 0; i < C; i++) {
        const h = Math.round(heightAt(trail, x0 + i));
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
      const CH = hi - lo + DEPTH;
      const [c, g] = canvas(C, CH);
      const img = g.createImageData(C, CH), px = new Uint32Array(img.data.buffer);
      for (let i = 0; i < C; i++) {
        const x = x0 + i, top = hi - Math.round(heightAt(trail, x));
        const pit = trail.pits.find((p) => x > p.x && x < p.x2);
        const cap = 7 + N.fbm(x / 13) * 8 + (x > START_X + 1620 ? 3 : 0) + Math.abs(Math.sin(x / 7)) * 2;
        const wall = pit ? Math.min(x - pit.x, pit.x2 - x) : 99;
        for (let y = top; y < CH; y++) {
          const d = y - top, b = bayer(x & 1023, y);
          let v;
          if (pit) {
            if (wall < 3) v = d < 3 ? 0 : d < 9 ? snow2 : d % 7 < 1 ? wallA : rim;
            else if (d < 24 + N.at(x / 5) * 5) v = 0;
            else {
              const q = (d - 24) / 46 + (b - 0.5) * 0.5;
              v = q < 0.35 ? wallA : q < 0.95 ? wallB : wallC;
            }
          } else if (d < cap) {
            v = d < 2 ? white : d < cap * 0.45 + b * 3 ? snow : d < cap - 1.4 ? snow2 : edge;
          } else {
            const e = d - cap;
            const zx = x + (b - 0.5) * 90 + Math.sin(d / 9) * 10;
            const soil = soils[zoneAt(zx)];
            let q = e / 44 + (N.at2(x / 26, d / 10) - 0.5) * 1.5 + (b - 0.5) * 0.7;
            // 돌멩이
            const cxl = Math.floor((x + 900) / 19), cyl = Math.floor(d / 15);
            const hsh = N.at(cxl * 7.13 + cyl * 31.7);
            if (hsh > 0.6) {
              const rx = 3 + hsh * 6, ry = 2 + hsh * 3.4;
              const ox = (x + 900) % 19 - 9.5 - (hsh - 0.7) * 8, oy = (d % 15) - 7.5;
              const k = (ox / rx) ** 2 + (oy / ry) ** 2;
              if (k < 1) q = oy < -ry * 0.35 ? q - 1.5 : oy > ry * 0.4 ? q + 0.9 : q - 0.7;
            }
            if (d > 190) q += (d - 190) / 45;
            v = soil[clamp(Math.round(q), 0, 4)];
          }
          if (v) px[y * C + i] = v;
        }
      }
      g.putImageData(img, 0, 0);
      const Yc = (x) => hi - Math.round(heightAt(trail, x));
      const r = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
      for (const q of sleepers) {
        const x = q.x - x0, sp = art.creature(q.kind);
        if (x < -30 || x > C + 30) continue;
        const y = Yc(q.x) + q.d + 8, w = sp.width / 2 + 5, h = sp.height / 2 + 5;
        for (let dy = -h; dy <= h; dy++) {
          const hw = Math.round(w * Math.sqrt(1 - (dy / h) ** 2));
          r('#1c1822', x - hw, y + dy, hw * 2, 1);
          r('#5a4640', x - hw - 1, y + dy, 1, 1);
          r('#5a4640', x + hw, y + dy, 1, 1);
        }
        r('#7a5f48', x - w + 3, y + h - 3, w * 2 - 6, 2);
        g.drawImage(sp, Math.round(x - sp.width / 2), Math.round(y + h - 2 - sp.height));
      }
      // 나무 계단과 난간
      for (let x = Math.ceil(x0 / 9) * 9; x < x0 + C; x += 9)
        if (zoneAt(x) === 'stairs' && !near(x, 9) && !SPOTS.some((p) => Math.abs(p.x - x) < 30)) {
          r('#5a3726', x - x0, Yc(x) + 1, 7, 3);
          r('#9a6a48', x - x0, Yc(x) + 1, 7, 1);
          r('#ffffff', x - x0 - 1, Yc(x) - 1, 5, 2);
        }
      out.push({ x: x0, hi, c });
    }
    return out;
  }

  // ── 화면 크기에 따라 다시 만드는 것들 ─────────────────────
  function resize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cw = window.innerWidth, ch = window.innerHeight;
    S = Math.max(1, Math.round((Math.min(cw, ch) * dpr) / (cw > ch ? 250 : 215)));
    W = Math.ceil((cw * dpr) / S);
    H = Math.ceil((ch * dpr) / S);
    el.width = W;
    el.height = H;
    el.style.width = `${(W * S) / dpr}px`;
    el.style.height = `${(H * S) / dpr}px`;
    main.imageSmoothingEnabled = false;
    [layer, lg] = canvas(W, H);
    [light, ig] = canvas(W, H);
    [shade, sg] = canvas(W, H);
    [frost, fg] = canvas(W, H);
    hor = Math.round(H * (W > H ? 0.6 : 0.5));
    [sky, skyG] = canvas(W, hor + 10);
    buildMountains();
    buildStars();
    let vg;
    [veil, vg] = canvas(W, H);
    const img = vg.createImageData(W, H), px = new Uint32Array(img.data.buffer);
    for (let y = 0; y < H; y++) {
      const a = 0.3 + 0.66 * clamp((y / H - 0.1) / 0.34);
      for (let x = 0; x < W; x++) px[y * W + x] = u32([6, 9, 26], Math.round((Math.min(9, Math.floor(a * 9 + bayer(x, y))) / 9) * 247));
    }
    vg.putImageData(img, 0, 0);
    painted = -1e9;
    frostLevel = -1;
    cam.ready = false;
  }

  function buildMountains() {
    const far = LEN + 200;
    mounts = [
      { par: 0.03, amp: 128, base: 0.0, haze: 0.5, wide: 118, seed: 3 },
      { par: 0.07, amp: 96, base: 0.12, haze: 0.28, wide: 82, seed: 41 },
      { par: 0.13, amp: 62, base: 0.3, haze: 0.1, wide: 56, seed: 87 },
    ].map((m) => {
      const w = Math.ceil(W + far * m.par + 40), k = H / 270;
      const h = Math.ceil((m.amp + 26) * k + H * 0.45);
      const idx = new Uint8Array(w * h);
      for (let x = 0; x < w; x++) {
        const u = (x + m.seed * 100) / (m.wide * k);
        const ridge = (1 - Math.abs(2 * M.at(u) - 1)) * 0.62 + (1 - Math.abs(2 * M.at(u * 2.3 + 7) - 1)) * 0.26 + M.at(u * 7) * 0.12;
        const top = Math.round((1 - ridge) * m.amp * k + 4);
        const line = 20 * k + M.fbm(u * 3 + 50) * 46 * k;
        for (let y = top; y < h; y++) {
          const d = y - top, b = bayer(x, y);
          const f = M.at((x + d * 0.75) / (9 * k) + m.seed) - M.at((x - d * 0.75) / (11 * k) + m.seed * 3) + (b - 0.5) * 0.18;
          const lit = f > -0.02;
          const snowy = d < line * (lit ? 1.15 : 0.8) + (b - 0.5) * 12;
          idx[y * w + x] = d < 1 ? 1 : snowy ? (lit ? 1 : 2) : (lit ? 3 : 4);
        }
      }
      const [c, g] = canvas(w, h);
      return { ...m, w, h, idx, c, g, k };
    });
    const [c, g] = canvas(W + 128, 46);
    mist = { c, g };
  }
  function buildStars() {
    const [c, g] = canvas(W, hor + 40);
    const r = rng(1614);
    for (let i = 0; i < W * 5; i++) {
      // 은하수
      const x = r() * W, t = x / W, y = hor * (0.95 - t * 0.95) + (r() + r() + r() - 1.5) * 34;
      g.fillStyle = `rgba(${190 + r() * 60},${200 + r() * 40},255,${0.1 + r() * 0.24})`;
      g.fillRect(Math.floor(x), Math.floor(y), 1, 1);
    }
    for (let i = 0; i < W * 0.75; i++) {
      const b = r();
      g.fillStyle = b > 0.86 ? '#ffffff' : b > 0.7 ? '#ffe7c4' : `rgba(214,226,255,${0.35 + b * 0.6})`;
      const x = Math.floor(r() * W), y = Math.floor(r() * hor);
      g.fillRect(x, y, 1, 1);
      if (b > 0.965) {
        g.fillStyle = 'rgba(255,255,255,.45)';
        g.fillRect(x - 1, y, 3, 1);
        g.fillRect(x, y - 1, 1, 3);
      }
    }
    stars = c;
  }
  addEventListener('resize', resize);
  resize();

  // 시각이 바뀌면 하늘과 산을 다시 칠한다. 한 프레임에 한 층씩.
  function paint(clock, force) {
    if (force || Math.abs(clock - painted) > 0.8) {
      painted = clock;
      pal = paletteAt(clock);
      toneHill();
      const h = sky.height, img = skyG.createImageData(W, h), px = new Uint32Array(img.data.buffer);
      const steps = 22, ramp = Array.from({ length: steps + 1 }, (_, i) => {
        const t = i / steps;
        return u32(t < 0.55 ? mix(pal.top, pal.mid, t / 0.55) : mix(pal.mid, pal.low, (t - 0.55) / 0.45));
      });
      const down = (clock - 14 * 60 - 40) / 162;
      const sx = W * sunX, sy = hor * (0.16 + 0.86 * down), glowOn = down < 1.12 ? 1 : 0;
      const R = 58 + 60 * clamp(down);
      const sunC = u32(mix(pal.sun, [255, 255, 255], 0.35));
      const sunRing = [0.16, 0.3, 0.46, 0.64];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < W; x++) {
          const b = bayer(x, y);
          let i = Math.min(steps, Math.floor((y / hor) * steps + b));
          let v = ramp[i];
          if (glowOn) {
            const r = Math.hypot(x - sx, (y - sy) * 1.1);
            if (r < 9 + down * 3) v = sunC;
            else if (r < R) {
              const q = Math.floor((1 - r / R) ** 1.6 * 4 + b);
              if (q > 0) v = u32(mix([v & 255, (v >> 8) & 255, (v >> 16) & 255], pal.sun, sunRing[Math.min(3, q - 1)]));
            }
          }
          px[y * W + x] = v;
        }
      skyG.putImageData(img, 0, 0);
      const { c, g } = mist;
      g.clearRect(0, 0, c.width, c.height);
      const mi = g.createImageData(c.width, c.height), mp = new Uint32Array(mi.data.buffer), col = u32(mix(pal.low, [255, 255, 255], 0.12));
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++) {
          const a = Math.sin((y / c.height) * Math.PI) * (0.35 + M.at2(x / 23, y / 9) * 0.75);
          if (a * 0.8 > bayer(x, y)) mp[y * c.width + x] = col;
        }
      g.putImageData(mi, 0, 0);
      turn = 3;
    }
    for (let n = force ? 3 : 1; n > 0 && turn > 0; n--) {
      const m = mounts[--turn];
      const p = [[0, 0, 0], pal.snow, mix(pal.snow, pal.shade, 0.55), mix(pal.shade, pal.snow, 0.12), mix(pal.shade, [10, 14, 40], 0.22)].map((c, i) => (i ? u32(mix(c, pal.low, m.haze)) : 0));
      const img = m.g.createImageData(m.w, m.h), px = new Uint32Array(img.data.buffer);
      for (let i = 0; i < px.length; i++) px[i] = p[m.idx[i]];
      m.g.putImageData(img, 0, 0);
    }
  }

  // ── 배경 ─────────────────────────────────────────
  function drawFar(s, cx, high, time) {
    main.drawImage(sky, 0, 0);
    main.fillStyle = css(pal.low);
    main.fillRect(0, hor + 9, W, H);
    if (s.dark > 0.15) {
      main.globalAlpha = clamp((s.dark - 0.15) * 1.4);
      main.drawImage(stars, 0, 0);
      const mx = Math.round(W * 0.2), my = Math.round(hor * 0.24);
      for (const [r, c] of [[17, 'rgba(190,206,255,.10)'], [12, 'rgba(200,214,255,.16)'], [7, '#f6f2df']]) disc(main, mx, my, r, c);
      main.fillStyle = '#d9d3bd';
      for (const [x, y, w, h] of [[-3, -2, 3, 2], [1, 1, 3, 2], [-1, 4, 2, 1], [2, -4, 1, 1]]) main.fillRect(mx + x, my + y, w, h);
      const tw = rng(5);
      for (let i = 0; i < 16; i++) {
        const x = Math.floor(tw() * W), y = Math.floor(tw() * hor * 0.8);
        if (Math.sin(time * (1.5 + tw() * 3) + i) > 0.6) {
          main.fillStyle = '#ffffff';
          main.fillRect(x, y, 1, 1);
        }
      }
      if (!shoot && Math.random() < 0.0022) shoot = { x: W * (0.3 + Math.random() * 0.6), y: hor * Math.random() * 0.3, t: 0 };
      main.globalAlpha = 1;
      if (shoot) {
        shoot.t += 0.03;
        for (let i = 0; i < 14; i++) {
          main.fillStyle = `rgba(255,255,255,${(1 - i / 14) * (1 - shoot.t)})`;
          main.fillRect(Math.round(shoot.x - shoot.t * 90 + i * 2), Math.round(shoot.y + shoot.t * 42 - i), 2, 1);
        }
        if (shoot.t > 1) shoot = null;
      }
    }
    mounts.forEach((m, k) => {
      const y = Math.round(hor - (m.amp * 0.62) * m.k + m.base * 100 * m.k + high * (10 + k * 17) * m.k);
      const x = -Math.round((cx + 200) * m.par) - 4;
      main.drawImage(m.c, x, y);
      if (k === 1) {
        drawGondola(cx, y + Math.round(10 * m.k), s, time);
        // 골짜기 마을의 불빛
        if (s.dark > 0.1) {
          const r = rng(77);
          for (let i = 0; i < 26; i++) {
            const lx = Math.round(r() * (W + 160) - (cx + 200) * m.par), ly = y + Math.round((74 + r() * 26) * m.k);
            main.fillStyle = r() < 0.7 ? `rgba(255,205,120,${s.dark * (0.55 + 0.45 * Math.sin(time * 2 + i * 3))})` : `rgba(255,140,90,${s.dark * 0.8})`;
            main.fillRect(lx, ly, 1, 1);
          }
        }
      }
      // 높이 오를수록 구름바다가 발아래 깔린다
      main.globalAlpha = clamp(0.35 + high * 0.6) * (k === 2 ? 0.9 : 0.75);
      const drift = (time * (2 + k * 1.5) + k * 40 + cx * m.par) % 64;
      main.drawImage(mist.c, -Math.round(drift), y + Math.round((58 + k * 6 - high * 8) * m.k));
      main.globalAlpha = 1;
    });
  }
  function drawGondola(cx, y, s, time) {
    const x0 = Math.round(W * 0.9 - (cx + 200) * 0.09 + 90);
    main.fillStyle = css(mix(pal.shade, [20, 24, 50], 0.5));
    const rope = (o) => y - 18 + Math.round(o < 60 ? o * -0.16 + ((o + 60) / 60) ** 2 * 1.2 : (o - 60) * 0.42 - 5);
    runs(main.fillStyle, W, (x) => rope(x - x0), () => 1);
    main.fillRect(x0 + 58, rope(60) - 3, 4, 60);
    main.fillRect(x0 + 54, rope(60) - 3, 12, 2);
    for (const o of [-120, -40]) {
      const x = x0 + o, yy = rope(o), sw = Math.round(Math.sin(time * 1.6 + o) * (0.6 + s.gust * 1.6));
      main.fillStyle = css(mix(pal.shade, [20, 24, 50], 0.5));
      main.fillRect(x + (sw >> 1), yy, 1, 5);
      main.fillStyle = css(mix([216, 65, 47], pal.shade, 0.35));
      main.fillRect(x - 4 + sw, yy + 5, 9, 7);
      main.fillStyle = css(mix([190, 222, 235], pal.shade, 0.35));
      main.fillRect(x - 3 + sw, yy + 6, 7, 3);
    }
  }

  // 길 뒤의 낮은 숲. 색은 paint에서 미리 입혀 둔다.
  let hillFirs = smallFirs, hillTone = ['#fff', '#dbe7ee', '#b7c9d6'];
  function toneHill() {
    const air = mix(pal.mid, pal.low, 0.35);
    const wash = (c) => mix([(c[0] * pal.amb[0]) / 255, (c[1] * pal.amb[1]) / 255, (c[2] * pal.amb[2]) / 255], air, 0.34);
    hillTone = ['#ffffff', '#d3e1ec', '#a9bfd2'].map((h) => css(wash(hex(h))));
    hillFirs = smallFirs.map((src) => {
      const [c, g] = canvas(src.width, src.height);
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = css(pal.amb);
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = css(air, 0.38);
      g.fillRect(0, 0, c.width, c.height);
      return c;
    });
  }
  function drawHill(cx, Y) {
    const P = 0.55, mid = cx + W / 2, y0 = heightAt(trail, mid);
    const drop = clamp((mid - (LEN - 330)) / 260) * 74; // 정상에서는 앞이 트여 산들이 내려다보인다
    const top = (x) => Y(y0 + (heightAt(trail, mid + (x - W / 2) * 0.8) - y0) * 0.8 + 18 - drop + N.fbm((x + cx * P) / 47) * 34);
    for (const t of hillTrees) {
      const x = Math.round(t.x * 1.4 - cx * P);
      if (x > -20 && x < W + 20) main.drawImage(hillFirs[t.k], x - 24, top(x) - hillFirs[t.k].height + t.sink + 4);
    }
    const line = Array.from({ length: W }, (_, x) => top(x));
    runs(hillTone[0], W, (x) => line[x], () => 5);
    runs(hillTone[1], W, (x) => line[x] + 5, () => H);
    runs(hillTone[2], W, (x) => line[x] + 19 + Math.round(N.at((x + cx * P) / 9) * 7), () => H);
  }
  // 높이가 같은 칸은 묶어서 한 번에 칠한다. 칸마다 칠하면 휴대폰에서 느리다.
  function runs(color, n, y, h) {
    main.fillStyle = color;
    for (let x = 0, from = 0, now = y(0); x <= n; x++) {
      const next = x < n ? y(x) : NaN;
      if (next === now) continue;
      main.fillRect(from, now, x - from, h());
      from = x;
      now = next;
    }
  }

  // ── 길 위 ─────────────────────────────────────────
  const bar = (c, x, y, w, h) => {
    lg.fillStyle = c;
    lg.fillRect(x, y, w, h);
  };
  function sway(sprite, x, y, amount, time, phase) {
    const h = sprite.height, bands = 5;
    for (let i = 0; i < bands; i++) {
      const y0 = Math.floor((h * i) / bands), y1 = Math.floor((h * (i + 1)) / bands);
      const o = Math.round(((1 - i / (bands - 1)) ** 1.4) * (Math.sin(time * 1.7 + phase) * 0.8 - amount * (2.4 + Math.sin(time * 11 + phase) * 1.2)));
      lg.drawImage(sprite, 0, y0, sprite.width, y1 - y0, x + o, y + y0, sprite.width, y1 - y0);
    }
  }
  // 글자도 도트로: 한 번 찍어 반투명 가장자리를 없애고 재사용한다
  const words = new Map();
  function text(t, x, y, color) {
    const id = t + color;
    if (!words.has(id)) {
      const [c, g] = canvas(t.length * 13 + 4, 16);
      g.font = FONT;
      g.textBaseline = 'alphabetic';
      g.fillStyle = color;
      g.fillText(t, 0, 12);
      const img = g.getImageData(0, 0, c.width, 16), d = img.data;
      let w = 0;
      for (let i = 3; i < d.length; i += 4) {
        d[i] = d[i] > 105 ? 255 : 0;
        if (d[i]) w = Math.max(w, ((i - 3) / 4) % c.width);
      }
      g.putImageData(img, 0, 0);
      words.set(id, { c, w: w + 1 });
    }
    const k = words.get(id);
    lg.drawImage(k.c, Math.round(x - k.w / 2), y - 12);
  }

  function drawBehind(s, cx, Y, time) {
    // 얼음폭포, 상고대 터널
    const fall = SPOTS[0].x - cx;
    if (fall > -90 && fall < W + 90) lg.drawImage(prop.icefall, fall - 65, Y(heightAt(trail, SPOTS[0].x)) - 96);
    for (const t of trees) {
      const x = t.x - cx;
      if (x > -60 && x < W + 60) sway(t.sprite, x - (t.sprite.width >> 1), Y(heightAt(trail, t.x)) - t.sprite.height + t.sink, s.gust, time, t.x);
    }
    const tun = SPOTS[1].x - cx;
    if (tun > -120 && tun < W + 120) for (const [i, o] of [[0, 34], [1, -34]]) sway(arch[i], tun + o - 46, Y(heightAt(trail, SPOTS[1].x + o)) - arch[i].height + 5, s.gust * 0.5, time, i);

    for (const t of trail.things) {
      if (t.type !== 'dump') continue;
      const x = t.x + 4 - cx;
      if (x < -60 || x > W + 60) continue;
      const at = dumpAt(s, t), sh = at !== undefined && at < DUMP.shake ? Math.round(Math.sin(time * 55) * 1.6) : 0;
      const y = Y(heightAt(trail, t.x + 4));
      lg.drawImage(firs[4], x - 24 + sh, y - firs[4].height + 5);
      if (at === undefined || at < DUMP.shake) {
        // 가지에 얹힌 무거운 눈
        const sag = at === undefined ? 0 : Math.round(at * 4);
        clump(x + sh, y - 60 + sag);
        if (sh && Math.random() < 0.5) bits.push({ x: t.x + 4 + (Math.random() - 0.5) * 30, y: heightAt(trail, t.x) + 52, vx: 0, vy: -20, g: 60, life: 0.7, c: '#ffffff', w: 1 });
      }
    }

    // 일주문과 석등
    const gate = 6 - cx;
    if (gate > -90 && gate < W + 90) {
      const y = Y(heightAt(trail, 6));
      lg.drawImage(prop.temple, gate - 57, y - 81);
      text('백련사', gate, y - 34, '#f2c230');
      for (const lx of [-66, 64]) {
        lg.drawImage(prop.lamp, gate + lx - 9, y - 30);
        if (s.dark > 0.05) bar('#ffd98a', gate + lx - 2, y - 20, 4, 5);
      }
    }
    // 난간 줄
    for (let x = START_X + 812; x < START_X + 1612; x += 26) {
      if (near(x, 6) || near(x + 26, 6) || near(x + 13, 14) || x + 26 - cx < -4 || x - cx > W + 4) continue;
      const y0 = Y(heightAt(trail, x)), y1 = Y(heightAt(trail, x + 26));
      for (const [px, py] of [[x - cx, y0], [x + 26 - cx, y1]]) {
        bar('#4b2f20', px, py - 17, 2, 18);
        bar('#ffffff', px, py - 18, 2, 2);
      }
      for (let i = 2; i < 26; i++) bar('#d3b98a', x - cx + i, Math.round(y0 + ((y1 - y0) * i) / 26 - 13 + Math.sin((i / 26) * Math.PI) * (3 + Math.sin(time * 3 + x) * s.gust)), 1, 1);
    }
    for (const q of signs) {
      const x = q.x - cx;
      if (x < -50 || x > W + 50) continue;
      const y = Y(heightAt(trail, q.x));
      bar('#4b2f20', x - 1, y - 46, 3, 47);
      for (const [o, t, dir] of [[-46, `향적봉 ${q.up}`, 1], [-28, `백련사 ${q.down}`, -1]]) {
        bar('#6b4329', x - 32, y + o, 64, 15);
        bar('#8a5a3a', x - 32, y + o, 64, 1);
        for (let i = 0; i < 7; i++) bar('#6b4329', dir > 0 ? x + 32 + i : x - 33 - i, y + o + i, 1, 15 - i * 2);
        bar('#ffffff', x - 31, y + o - 2, 60, 2);
        text(t, x, y + o + 12, '#f6f1e4');
      }
    }
    for (const p of SPOTS) {
      const x = p.x - cx + (p.key === 'icefall' ? 24 : -30);
      if (x < -20 || x > W + 20) continue;
      lg.drawImage(prop.post, x - 9, Y(heightAt(trail, p.x)) - 27);
    }
    // 정상
    const top = LEN + 26 - cx;
    if (top > -120 && top < W + 120) {
      const y = Y(heightAt(trail, LEN + 26));
      lg.drawImage(prop.cairn, top + 34, y - 34);
      lg.drawImage(prop.stone, top - 30, y - 51);
      text('향적봉', top, y - 26, '#23283a');
      text('1614m', top, y - 12, '#23283a');
    }
    for (const r of ribbons) {
      const x = r.x - cx;
      if (x < -16 || x > W + 16) continue;
      const y = Y(heightAt(trail, r.x));
      bar('#5d4c49', x, y - 26, 2, 27);
      bar('#ffffff', x, y - 27, 2, 2);
      for (const [o, c, d] of [[-25, '#d8412f', '#a52c22'], [-20, '#f2c230', '#bf8d1e']])
        for (let i = 0; i < 10; i++) {
          const wave = Math.round(Math.sin(time * (5 + s.gust * 9) - i * 0.7 + r.x) * (i / 9) * (1.2 + s.gust * 1.6) + (1 - Math.min(1, s.gust * 1.5)) * i * 0.35);
          bar(i % 4 === 3 ? d : c, x - 1 - i, y + o + wave, 1, 3);
        }
    }
  }
  function clump(x, y) {
    for (let i = -17; i <= 17; i++) {
      const u = i / 18, top = Math.round(-Math.sqrt(1 - u * u) * 12 + Math.sin(i * 0.8) * 1.3), low = Math.round(4 + Math.sin(i * 1.15) * 2.2 - Math.abs(u) * 5);
      if (i % 3) bar('#33595d', x + i, y + low, 1, 3 + ((i * 7) & 3));
      bar('#ffffff', x + i, y + top, 1, low - top);
      bar('#c3d5df', x + i, y + low - 3 - ((i * 5) & 1), 1, 3);
      if (i > 5) bar('#dbe7ee', x + i, y + top + 3, 1, Math.max(1, low - top - 5));
    }
  }

  function drawGround(s, cx, Y, time) {
    for (const c of chunks) {
      const x = c.x - cx;
      if (x > W || x < -256) continue;
      const y = Y(c.hi);
      lg.drawImage(c.c, x, y);
      if (y + c.c.height < H) bar('#262331', x, y + c.c.height, 256, H);
    }
    for (const q of sleepers) {
      const x = q.x - cx, y = Y(heightAt(trail, q.x)) + q.d;
      if (x < -20 || x > W + 20) continue;
      for (let i = 0; i < 2; i++) {
        const t = (time * 0.5 + i * 0.5 + q.x) % 1;
        lg.globalAlpha = Math.sin(t * Math.PI) * 0.8;
        const zx = x + 9 + Math.round(t * 5), zy = Math.round(y + 2 - t * 11), w = 3;
        bar('#e8ddc8', zx, zy, w, 1);
        bar('#e8ddc8', zx + 1, zy + 1, 1, 1);
        bar('#e8ddc8', zx, zy + 2, w, 1);
      }
      lg.globalAlpha = 1;
    }
    for (const t of trail.things) {
      const x = t.x - cx;
      if (x > W + 30 || t.x2 - cx < -30) continue;
      const w = t.x2 - t.x, y = Y(heightAt(trail, t.x));
      if (t.type === 'gap') {
        if (t.zone === 'forest') {
          // 얼음 밑을 흐르는 계곡물
          for (let i = 3; i < w - 2; i++) {
            const k = Math.sin(i * 0.9 + time * 5) + Math.sin(i * 0.4 - time * 3);
            bar('#1f4f63', x + i, y + 50, 1, 9);
            bar(k > 0.9 ? '#bfe9f2' : k > 0 ? '#4f9fb8' : '#2f7891', x + i, y + 48 + Math.round(k * 0.6), 1, 3);
          }
        }
        for (let i = 4; i < w - 3; i += 5) {
          const l = 3 + ((t.x + i * 7) % 6);
          if (i < 7 || i > w - 9) bar('#d6f0f7', x + i, y + 6, 1, l);
        }
        lip(x, y);
        lip(x + w, y);
      } else if (t.type === 'cornice') {
        const cr = s.crumble.get(t) ?? 0;
        if (!s.fallen.has(t)) {
          const j = cr ? Math.round(Math.sin(time * 60) * 0.8 * (0.4 + cr)) : 0;
          for (let i = 0; i <= w; i++) {
            const h = Y(heightAt(trail, t.x + i)) + j, thick = 7 + Math.round(Math.sin(i / 3) * 1.6 + (Math.abs(i - w / 2) / w) * 9);
            bar('#ffffff', x + i, h, 1, 3);
            bar('#dcebf2', x + i, h + 3, 1, thick - 3);
            bar('#8fb4cc', x + i, h + thick, 1, 2);
            if (i % 6 === 2) bar('#cdeaf4', x + i, h + thick + 2, 1, 2 + (i % 4));
          }
          // 멀리서도 보이는 실금
          const n = 2 + Math.floor(cr * 6);
          for (let k = 0; k < n; k++) {
            const o = 7 + k * 3 + ((k * 5) % 4);
            if (o < w - 3) for (let i = 0; i < 6; i++) bar(cr ? '#3f5f80' : '#7fa3bd', x + o + ((i * 3 + k) % 3) - 1, y + 1 + i + j, 1, 1);
          }
        } else {
          lip(x, y);
          lip(x + w, y);
        }
      } else if (t.type === 'rock') {
        const b = blocks[t.zone];
        lg.drawImage(b, x - 4, Y(heightAt(trail, t.x + 5)) - b.height + 4);
      } else if (t.type === 'ice') {
        for (let i = 0; i < w; i++) {
          const h = Y(heightAt(trail, t.x + i)), k = (i + Math.floor(time * 7)) % 46;
          bar('#5f9fbe', x + i, h + 4, 1, 3);
          bar('#8ccbe0', x + i, h + 1, 1, 4);
          bar(k < 4 ? '#ffffff' : '#c9eef6', x + i, h, 1, 1);
          if ((i + ((t.x / 3) | 0)) % 13 < 5) bar('#d9f5fa', x + i, h + 3, 1, 1);
        }
      } else if (t.type === 'dump' && mounds.has(t)) {
        for (let i = -13; i <= 13; i++) bar('#ffffff', x + 4 + i, Y(heightAt(trail, t.x + 4 + i)) - Math.round(Math.sqrt(1 - (i / 14) ** 2) * 5), 1, 6);
      }
    }
    for (const f of s.steps) {
      const x = f - cx;
      if (x < -3 || x > W || gapAt(trail, f, s.fallen)) continue;
      const y = Y(heightAt(trail, f));
      bar('#a9bfce', x, y, 4, 1);
      bar('#ccdbe5', x + 1, y + 1, 3, 1);
    }
  }
  function lip(x, y) {
    bar('#ffffff', x - 4, y - 1, 8, 4);
    bar('#cfdfe8', x - 3, y + 3, 6, 1);
  }
  // 깊은 눈은 사람 앞에 그려 다리가 묻히게 한다
  function drawDrifts(cx, Y) {
    for (const t of trail.things) {
      if (t.type !== 'drift' || t.x - cx > W + 10 || t.x2 - cx < -10) continue;
      const w = t.x2 - t.x;
      for (let i = -6; i < w + 6; i++) {
        const u = clamp((i + 6) / (w + 12)), y = Y(heightAt(trail, t.x + i));
        const h = Math.round(Math.sin(u * Math.PI) ** 0.5 * 7 + Math.sin((t.x + i) / 6) * 1.4);
        if (h <= 0) continue;
        bar('#ffffff', t.x + i - cx, y - h, 1, 3);
        bar((t.x + i) % 9 < 3 ? '#d6e4ec' : '#eaf3f6', t.x + i - cx, y - h + 3, 1, h + 1);
      }
    }
  }
  function drawWild(s, cx, Y, time, dt) {
    for (const w of wild) {
      if (w.gone) continue;
      if (!w.vx && Math.abs(s.x - w.x) < 52 && s.ground) {
        const away = Math.sign(w.x - s.x) || 1;
        w.vx = away * (w.kind === 'crow' ? 62 + Math.random() * 30 : 108);
        w.vy = w.kind === 'crow' ? 46 : 0;
        view.onWild?.(w.kind);
      }
      if (w.vx) {
        w.x += w.vx * dt;
        if (w.kind === 'crow') {
          w.y += w.vy * dt;
          w.vy += 8 * dt;
        } else {
          w.t = (w.t ?? 0) + dt * 5;
          w.y = heightAt(trail, w.x) + Math.abs(Math.sin(w.t * 2)) * 9;
        }
        if (Math.abs(w.x - s.x) > W) w.gone = true;
      }
      const x = Math.round(w.x) - cx;
      if (x < -16 || x > W + 16) continue;
      const sp = art.creature(w.kind === 'crow' ? (w.vx ? (Math.sin(time * 22) > 0 ? 'crowUp' : 'crowDown') : 'crow') : w.vx ? 'hareRun' : 'hare');
      const y = Y(w.y) - sp.height + 1 - (w.kind === 'crow' && !w.vx && Math.sin(time * 5 + w.home) > 0.92 ? 1 : 0);
      lg.save();
      lg.translate(x, y);
      if (w.vx > 0) lg.scale(-1, 1);
      lg.drawImage(sp, -(sp.width >> 1), 0);
      lg.restore();
    }
  }
  function drawBits(cx, Y, dt) {
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= p.g * dt;
      p.life -= dt;
      if (p.life <= 0) {
        bits.splice(i, 1);
        continue;
      }
      lg.globalAlpha = p.a ? clamp(p.life / p.a) * 0.55 : 1;
      bar(p.c, Math.round(p.x) - cx, Y(p.y), p.w, p.w);
    }
    lg.globalAlpha = 1;
    for (let i = falling.length - 1; i >= 0; i--) {
      const f = falling[i];
      f.t += dt;
      const u = Math.min(1, f.t / (DUMP.land - DUMP.shake));
      const y = Y(f.y + 54 * (1 - u * u));
      const x = Math.round(f.x) - cx;
      for (let k = 0; k < 7; k++) bar(k % 3 ? '#ffffff' : '#c6d6e0', x - 13 + ((k * 11) % 24), y - 14 + ((k * 7) % 13), 7, 6);
      bar('#ffffff', x - 11, y - 12, 22, 10);
      if (u >= 1) falling.splice(i, 1);
    }
  }

  function burst(x, y, n, o = {}) {
    for (let i = 0; i < n; i++)
      bits.push({ x: x + (Math.random() - 0.5) * (o.wide ?? 8), y: y + Math.random() * 2, vx: (Math.random() - 0.5) * (o.spread ?? 40) + (o.vx ?? 0), vy: Math.random() * (o.up ?? 18), g: o.g ?? 70, life: 0.3 + Math.random() * (o.life ?? 0.4), c: Math.random() < 0.7 ? '#ffffff' : '#cfdfe8', w: Math.random() < 0.4 ? 2 : 1 });
  }

  // ── 한 장면 ────────────────────────────────────────
  const flakes = Array.from({ length: 190 }, () => ({ x: rnd() * 2000, y: rnd() * 2000, z: 0.3 + rnd() ** 2 }));

  function draw(s, time, dt, opts = {}) {
    const wide = W > H;
    const summit = s.top && s.stun > 0;
    const fx = opts.focus?.[0] ?? (summit ? 0.42 : 0.5 - s.face * 0.13);
    const fy = opts.focus?.[1] ?? (summit ? 0.72 : wide ? 0.7 : 0.56);
    const tx = s.x - W * fx, ty = s.y - H * (1 - fy);
    if (!cam.ready) Object.assign(cam, { x: tx, y: ty, ready: true });
    cam.x += (tx - cam.x) * Math.min(1, dt * (summit ? 1.6 : 3.2));
    cam.y += (ty - cam.y) * Math.min(1, dt * (summit ? 1.6 : s.pit ? 2 : 5));
    shake = Math.max(0, shake - dt * 16);
    for (const k of ['land', 'photo', 'snow']) look[k] = Math.max(0, look[k] - dt);
    if (s.ground && !wasGround) look.land = 0.1;
    wasGround = s.ground;
    look.down = s.phase === 'lose' ? Math.min(1, look.down + dt * 3) : 0;

    const jx = opts.calm ? 0 : Math.round((Math.random() - 0.5) * shake), jy = opts.calm ? 0 : Math.round((Math.random() - 0.5) * shake);
    const cx = Math.round(cam.x) + jx, cy = Math.round(cam.y) + jy;
    const Y = (y) => H - Math.round(y - cy);
    const high = clamp((altitudeAt(trail, cx + W / 2) - 900) / 714);

    const sun = opts.sun ?? 0.74;
    const jump = painted < 0 || Math.abs(s.clock - painted) > 6 || sun !== sunX;
    sunX = sun;
    paint(s.clock, jump);
    drawFar(s, cx, high, time);
    drawHill(cx, Y);

    lg.clearRect(0, 0, W, H);
    drawBehind(s, cx, Y, time);
    drawGround(s, cx, Y, time);
    drawWild(s, cx, Y, time, dt);
    if (!opts.empty) art.drawHiker(lg, Math.round(s.x) - cx, Y(s.y) + 1, s, time, look);
    drawDrifts(cx, Y);
    drawBits(cx, Y, dt);

    // 입김
    if (!opts.empty && time > breathAt && s.phase === 'play' && !s.pit) {
      breathAt = time + (s.warm < 35 ? 0.9 : s.moving ? 1.5 : 2.4);
      for (let i = 0; i < 5; i++) bits.push({ x: s.x + s.face * (6 + i), y: s.y + 24 + Math.random() * 2, vx: s.face * (7 + i * 2) - s.gust * 50, vy: 3 + Math.random() * 4, g: -4, life: 0.5 + i * 0.08, a: 0.6, c: '#ffffff', w: 2 });
    }

    // 빛: 땅에 닿는 하늘빛 + 불빛을 곱한다
    const lit = [];
    if (s.dark > 0.02) {
      const at = [Math.round(s.x) - cx, Y(s.y) - 20];
      const flick = s.light === 'phone' && s.phone < 2.5 && Math.sin(time * 37) > 0.2 ? 0.45 : 1;
      if (!opts.empty) lit.push([s.light, at[0], at[1], flick, s.face]);
      for (const lx of [-60, 70]) if (lx - cx > -60 && lx - cx < W + 60) lit.push(['lamp', lx - cx, Y(heightAt(trail, lx)) - 17, 0.9 + Math.sin(time * 9 + lx) * 0.06, 1]);
    }
    const beamAt = (g, set) => {
      for (const [kind, x, y, a, face] of lit) {
        const b = set[kind];
        g.globalAlpha = a * clamp(s.dark * 1.5);
        g.save();
        g.translate(x, y);
        if (face < 0) g.scale(-1, 1);
        g.drawImage(b, -(b.width >> 1), -(b.height >> 1));
        g.restore();
      }
      g.globalAlpha = 1;
    };
    ig.globalCompositeOperation = 'source-over';
    ig.fillStyle = css(pal.amb);
    ig.fillRect(0, 0, W, H);
    ig.globalCompositeOperation = 'lighter';
    beamAt(ig, glow);
    ig.globalCompositeOperation = 'destination-in';
    ig.drawImage(layer, 0, 0);
    lg.globalCompositeOperation = 'multiply';
    lg.drawImage(light, 0, 0);
    lg.globalCompositeOperation = 'source-over';
    main.drawImage(layer, 0, 0);

    // 어둠. 별 보는 자리에 서면 걷힌다.
    const starry = s.top && s.dark > 0.6 && Math.abs(s.x - SPOTS[2].x) < 22 && s.still > 0;
    reveal += ((starry ? 1 : 0) - reveal) * Math.min(1, dt * 2.5);
    if (s.dark > 0.02 && !opts.bright) {
      sg.globalCompositeOperation = 'source-over';
      sg.clearRect(0, 0, W, H);
      sg.globalAlpha = clamp(s.dark * 1.1) * (1 - reveal * 0.55) * (s.phase === 'win' ? 0.8 : 1);
      sg.drawImage(veil, 0, 0);
      sg.globalAlpha = 1;
      sg.globalCompositeOperation = 'destination-out';
      beamAt(sg, beams);
      if (s.light !== 'none') beamAt(sg, beams);
      sg.globalCompositeOperation = 'source-over';
      main.drawImage(shade, 0, 0);
    }

    drawSnow(s, cx, cy, dt, opts, lit[0]);
    drawFrost(opts.empty || opts.attract ? 100 : s.warm);

    if (snap) {
      const w = Math.min(128, W & ~3), h = w * 0.75, x = clamp(Math.round(s.x) + (summit ? 16 : 0) - cx - w / 2, 0, Math.max(0, W - w)), y = clamp(Y(s.y) - Math.round(h * 0.86), 0, H - h);
      const [c, g] = canvas(w, h);
      g.drawImage(el, x, y, w, h, 0, 0, w, h);
      snap(c);
      snap = null;
      flash = 1;
    }
    if (flash > 0) {
      main.fillStyle = `rgba(255,255,255,${opts.calm ? flash * 0.4 : flash})`;
      main.fillRect(0, 0, W, H);
      flash = Math.max(0, flash - dt * 2.6);
    }
  }

  function drawSnow(s, cx, cy, dt, opts, lamp) {
    const blow = 10 + s.gust * 230;
    const night = s.dark > 0.5 && !opts.bright;
    const R = lamp ? lightRadius(s) * 0.8 : 0;
    const n = Math.min(flakes.length, Math.round((W * H) / 640));
    const streak = s.gust > 0.3;
    for (let i = 0; i < n; i++) {
      const f = flakes[i];
      f.x -= (blow * f.z + 5) * dt;
      f.y += (20 + s.gust * 26) * (0.4 + f.z) * dt;
      const x = Math.floor((((f.x - cx * f.z * 0.6) % W) + W) % W);
      const y = Math.floor((((f.y + cy * f.z * 0.6) % H) + H) % H);
      let a = 0.55 + f.z * 0.4;
      if (night) {
        const d = lamp ? Math.hypot(x - lamp[1] - lamp[4] * R * 0.35, y - lamp[2]) : 999;
        a = d < R ? 0.95 * (1 - (d / R) * 0.6) : 0.16;
      }
      main.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      const big = f.z > 0.85 ? 2 : 1;
      if (streak) main.fillRect(x, y, Math.round(3 + s.gust * 11 * f.z), 1);
      else main.fillRect(x, y, big, big);
    }
  }
  // 체온이 떨어지면 화면 가장자리부터 성에가 낀다
  function drawFrost(warm) {
    const level = Math.round(clamp((48 - warm) / 48) * 12);
    if (level !== frostLevel) {
      frostLevel = level;
      fg.clearRect(0, 0, W, H);
      if (level > 0) {
        const img = fg.createImageData(W, H), px = new Uint32Array(img.data.buffer), reach = 6 + level * Math.min(W, H) * 0.026;
        for (let y = 0; y < H; y++)
          for (let x = 0; x < W; x++) {
            const e = Math.min(x, y * 1.8, W - 1 - x, H - 1 - y), e2 = Math.min(x + y, W - x + y, x + H - y, W - x + H - y) * 0.42;
            const d = Math.min(e, e2);
            if (d > reach) continue;
            const crystal = Math.abs(Math.sin((x + y) * 0.35 + N.at2(x / 9, y / 9) * 8)) * 0.5 + N.at2(x / 5, y / 5) * 0.6;
            const v = (1 - d / reach) * 1.15 + (crystal - 0.55) * 0.9;
            if (v > bayer(x, y) * 0.9 + 0.12) px[y * W + x] = u32(v > 1 ? [255, 255, 255] : [206, 230, 242], v > 0.75 ? 225 : 150);
          }
        fg.putImageData(img, 0, 0);
      }
    }
    if (level > 0) main.drawImage(frost, 0, 0);
  }

  const view = {
    draw,
    burst,
    shake: (n) => { shake = Math.max(shake, n); },
    // 사진: 다음 장면을 그린 직후 한 장 떠서 돌려준다
    photo: (cb) => { snap = cb; look.photo = 0.9; },
    dumpFall: (x) => falling.push({ x, y: heightAt(trail, x), t: 0 }),
    dumpLand: (x, hit) => {
      mounds.add(trail.things.find((t) => t.type === 'dump' && t.x + 4 === x));
      burst(x, heightAt(trail, x) + 4, 34, { wide: 24, spread: 130, up: 70, life: 0.5 });
      if (hit) look.snow = 1.6;
    },
    crumble: (x) => burst(x, heightAt(trail, x) - 4, 44, { wide: 32, spread: 30, up: 6, g: 240, life: 0.7 }),
    fontReady: () => words.clear(),
    size: () => ({ W, H, S }),
    reset() {
      cam.ready = false;
      bits.length = falling.length = 0;
      mounds.clear();
      reveal = flash = shake = 0;
      Object.assign(look, { land: 0, photo: 0, snow: 0, down: 0 });
      for (const w of wild) Object.assign(w, { x: w.home, y: heightAt(trail, w.home), vx: 0, vy: 0, gone: false, t: 0 });
    },
  };
  return view;
}

function disc(g, cx, cy, r, color) {
  g.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y));
    g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
  }
}
