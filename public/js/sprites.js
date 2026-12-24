// 도트 그림 조각. 이미지 파일 없이 코드로 찍는다.
import { rng } from './sim.js';

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext('2d', { willReadFrequently: false });
  g.imageSmoothingEnabled = false;
  return [c, g];
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;

const INK = '#1a1c30';
export function outline(src, color = INK) {
  const [c, g] = canvas(src.width + 2, src.height + 2);
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(src, x, y);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  g.drawImage(src, 1, 1);
  return c;
}

// ── 준비물 아이콘 14종 ─────────────────────────────────
const PAL = {
  k: '#1a1c30', w: '#ffffff', l: '#cfd6e0', g: '#8a94a8', d: '#4d5568', r: '#d8412f', R: '#8f2430', y: '#f2c230', Y: '#b57f1e',
  o: '#ee8a35', b: '#9a6238', B: '#5a3726', n: '#3f8a74', N: '#1f5a4e', t: '#38a898', T: '#1d6a62', c: '#f6f1e4', C: '#d3c4a2', u: '#4a5588', U: '#2c335c', s: '#8fc6dc',
};
const ICONS = {
  crampon: ['..rrrrrrrrrr..', '.rrRRRRRRRRrr.', '.rR........Rr.', '.rR........Rr.', '.rrRRRRRRRRrr.', '..rrrrrrrrrr..', '..l.l.ll.l.l..', '.lglglllglgll.', '.gl.lg..gl.lg.', '.l..l....l..l.', '.w..w....w..w.'],
  gaiter: ['...tttttttt...', '...kTTTTTTk...', '...ttttttTT...', '...ttttttTT...', '....tttttTT...', '....ttwttTT...', '....twwwtTT...', '....ttwttTT...', '....tttttTT...', '...ttttttTTt..', '..ttttttttTTt.', '..tttttttttTTt', '..kkkyykkkkkk.'],
  pole: ['bb..........bb', 'bBb........bBb', '.kkl......lkk.', '...l......l...', '...rl....lr...', '....l....l....', '....rl..lr....', '.....l..l.....', '......ll......', '......ll......', '.....l..l.....', '....l....l....', '..ddd....ddd..', '...g......g...'],
  boots: ['...bbbbb......', '...bBcBb......', '...bbbbb......', '...bbcbb......', '...bbbbb......', '...bBcbbb.....', '...bbbbcbbb...', '..bbbbbbbbbbb.', '..bbbbbbbbbbbb', '..BBBBBBBBBBBB', '..yyyyyyyyyyyy', '..d.dd.dd.dd..'],
  warm: ['.....rrrr.....', '....rRRRRr....', '..rrrrkkrrrr..', '.rrrrrkkrrrrr.', '.RRRRRkkRRRRR.', '.rrrrrkkrrrrr.', '.rrkrrkkrrkrr.', '.RRkRRkkRRkRR.', '.rrkrrkkrrkrr.', '.rrkrrkkrrkrr.', '.RRkRRkkRRkRR.', '.cckrrkkrrkcc.', '...rrrkkrrr...'],
  jacket: ['.....yyyy.....', '....yYYYYy....', '....yYkkYy....', '..yyyyYYyyyy..', '.yyyyyrryyyyy.', '.yyYyyrryyYyy.', '.yyYyyrryyYyy.', '.yyYyyrryyYyy.', '.yyYyyrryyYyy.', '.yyYYYrrYYYyy.', '.kkYyyrryyYkk.', '...yyyrryyy...', '...YYYYYYYY...'],
  gloves: ['..uuu....uuu..', '.uuuuu..uuuuu.', '.uuuuu..uuuuu.', '.uUuUu..uUuUu.', '.uuuuuuuuuuuu.', '.uuuuuUUuuuuu.', '.uuuuuUUuuuuu.', '..uuuu..uuuu..', '..rrrr..rrrr..', '..cCcC..cCcC..', '..cccc..cccc..'],
  hat: ['......cc......', '.....cccc.....', '......cC......', '....nnnnnn....', '...nnNnnNnn...', '..nnnNnnNnnn..', '..nnnNnnNnnn..', '..nnnNnnNnnn..', '.nnnnNnnNnnnn.', '.cccccccccccc.', '.cCcCcCcCcCcC.', '.CcCcCcCcCcCc.'],
  neck: ['...tttttttt...', '..tTTTTTTTTt..', '.tttttttttttt.', '.tcctcctcctcc.', '.tttttttttttt.', '..tTTTTTTTTt..', '...tttttttt...', '.......tTt....', '.......tct....', '.......tTt....', '.......tct....', '.......t.t....'],
  thermos: ['.....llll.....', '.....lggl.....', '.....dddd.....', '....ssssss....', '....swssuu....', '....swssuu....', '....uuuuUU....', '....uwuuUU....', '....uuuuUU....', '....uuuuUU....', '....swssuu....', '....swssuu....', '....dddddd....'],
  food: ['.....kkkk.....', '...kkwwwwkk...', '..kwwwcwwwwk..', '..kwwyywwcwk..', '.kwwyyyrrwwwk.', '.kcwyyrrrnwwk.', '.kwwoonrrnwwk.', '.kwwoonnnnwck.', '.kwwwoonnwwwk.', '..kwcwwwwwwk..', '..kwwwwwcwwk..', '...kkwwwwkk...', '.....kkkk.....'],
  lantern: ['....rrrrrr....', '..rrRRRRRRrr..', '.rR........Rr.', '.r..dddddd..r.', 'rR.dlllllld.Rr', 'r..dlyyyyld..r', 'r..dlywwyld..r', '...dlyyyyld...', '...dlllllld...', '....dddddd....', '..............', '...y..yy..y...', '..y...yy...y..'],
  hotpack: ['...o...o...o..', '..o...o...o...', '...o...o...o..', '..............', '.cccccccccccc.', '.crrrrrrrrrrc.', '.crrrroorrrrc.', '.crrroooorrrc.', '.crrrooyorrrc.', '.crrroyyorrrc.', '.crrrroorrrrc.', '.cccccccccccc.'],
  battery: ['....ll..ll....', '..uuuuuuuuuU..', '..uuuuuuuuuU..', '..uuuuuyuuuU..', '..uuuuyyuuuU..', '..uuuyyuuuuU..', '..uuyyyyyuuU..', '..uuuuyyuuuU..', '..uuuyyuuuuU..', '..uuuyuuuuuU..', '..uuuuuuuuuU..', '..unununuuuU..', '..UUUUUUUUUU..'],
};
const iconCache = new Map();
export function icon(key) {
  if (!iconCache.has(key)) {
    const rows = ICONS[key];
    const [c, g] = canvas(14, 14);
    const top = Math.floor((14 - rows.length) / 2);
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (PAL[ch]) {
        g.fillStyle = PAL[ch];
        g.fillRect(x, y + top, 1, 1);
      }
    }));
    iconCache.set(key, outline(c));
  }
  return iconCache.get(key);
}
const urls = new Map();
export function iconURL(key) {
  if (!urls.has(key)) urls.set(key, icon(key).toDataURL());
  return urls.get(key);
}

// ── 나무 ───────────────────────────────────────────
export function firTree(seed, h) {
  const rnd = rng(seed);
  const [c, g] = canvas(48, h + 4);
  const cx = 24;
  g.fillStyle = '#4a3530';
  g.fillRect(cx - 2, h - 10, 4, 14);
  g.fillStyle = '#6a4d3e';
  g.fillRect(cx - 2, h - 10, 1, 14);
  const tiers = Math.round(h / 11);
  for (let i = tiers - 1; i >= 0; i--) {
    const th = 15, top = Math.round((i / tiers) * (h - 14));
    const wide = 4 + (i / tiers) * 15 + rnd() * 2;
    for (let y = 0; y < th; y++) {
      const half = 1 + (y / th) * wide;
      for (let x = -Math.ceil(half); x <= half; x++) {
        const tip = Math.abs(x) / (half + 0.01);
        if (y > th - 4 && (rnd() < 0.4 || tip > 0.86)) continue;
        const lit = x / (half + 1) + rnd() * 0.5;
        g.fillStyle = lit < -0.1 ? '#4c7a72' : lit < 0.45 ? '#33595d' : '#23404b';
        if (y < 3 + (1 - tip) * 5 + rnd() * 2 && tip < 0.9 - rnd() * 0.15) g.fillStyle = lit < 0.35 ? '#ffffff' : '#c3d5df';
        g.fillRect(cx + x, top + y, 1, 1);
      }
    }
  }
  return c;
}

function limbs(g, rnd, x, y, a, len, w, opt) {
  for (let i = 0; i < len; i++) {
    x += Math.cos(a);
    y -= Math.sin(a);
    a += (rnd() - 0.5) * opt.bend;
    g.fillStyle = opt.dark;
    g.fillRect(Math.round(x), Math.round(y), w, w);
    if (w > 1) {
      g.fillStyle = opt.light;
      g.fillRect(Math.round(x), Math.round(y), 1, w);
    }
    if (rnd() < opt.snow) {
      g.fillStyle = '#ffffff';
      g.fillRect(Math.round(x), Math.round(y) - 1, w, 1);
    }
    if (opt.rime && rnd() < opt.rime * (w > 2 ? 0.5 : 1)) {
      // 상고대는 바람 불어오는 쪽으로 깃털처럼 자란다
      const r = 1 + Math.floor(rnd() * 3);
      g.fillStyle = rnd() < 0.7 ? '#ffffff' : '#cfe0ea';
      g.fillRect(Math.round(x) + 1, Math.round(y) - 1, r + 1, 1);
      g.fillRect(Math.round(x), Math.round(y) - 2, r, 1);
    }
    if (i > 4 && rnd() < opt.fork && len > 5) limbs(g, rnd, x, y, a + (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 0.6), len * (0.4 + rnd() * 0.3), Math.max(1, w - 1), opt);
  }
}
export function bareTree(seed, h) {
  const rnd = rng(seed);
  const [c, g] = canvas(70, h + 4);
  const opt = { dark: '#54443f', light: '#7b655a', snow: 0.75, fork: 0.13, bend: 0.2 };
  limbs(g, rnd, 34, h + 4, 1.57, h * 0.5, 3, opt);
  for (const a of [1.1, 1.6, 2.1]) limbs(g, rnd, 34, h * 0.58, a, h * 0.42, 2, opt);
  return c;
}
export function rimeTree(seed, h, lean = 0) {
  const rnd = rng(seed);
  const [c, g] = canvas(92, h + 4);
  const opt = { dark: '#5b4a4e', light: '#86727a', snow: 0.9, rime: 0.85, fork: 0.17, bend: 0.22 };
  limbs(g, rnd, 45 - lean * 12, h + 4, 1.57 - lean * 0.28, h * 0.45, 4, opt);
  const x = 45 - lean * 12 + lean * h * 0.12;
  for (const a of [0.55, 1.05, 1.6, 2.15, 2.6]) limbs(g, rnd, x, h * 0.6, a - lean * 0.25, h * (0.32 + rnd() * 0.16), 2, opt);
  return c;
}

// ── 길가의 것들 ─────────────────────────────────────
const rect = (g, c, x, y, w, h) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
};

// 백련사 일주문
export function temple() {
  const [c, g] = canvas(112, 82);
  const cx = 56;
  for (const x of [-30, 26]) {
    rect(g, '#7e2a22', cx + x, 36, 7, 42);
    rect(g, '#b8442f', cx + x + 1, 36, 3, 42);
    rect(g, '#8893a3', cx + x - 2, 76, 11, 6);
    rect(g, '#b7c0cc', cx + x - 2, 76, 11, 1);
  }
  rect(g, '#7e2a22', cx - 42, 36, 84, 5);
  rect(g, '#b8442f', cx - 42, 36, 84, 2);
  // 단청
  for (let x = -44; x < 44; x += 4) {
    rect(g, '#2f7d6b', cx + x, 29, 4, 7);
    rect(g, ['#e8b93c', '#d8412f', '#5f9fc4'][((x + 44) / 4) % 3], cx + x + 1, 31, 2, 3);
    rect(g, '#1f4a46', cx + x, 35, 4, 1);
  }
  for (let x = -54; x <= 54; x++) {
    const u = Math.abs(x) / 54;
    const eave = 28 - Math.round(u ** 2.6 * 8);
    const top = Math.max(4, Math.round(5 + Math.max(0, u - 0.62) * 36));
    for (let y = top; y <= eave; y++) {
      const tile = (x + 54) % 5;
      g.fillStyle = tile < 2 ? '#565f78' : tile === 4 ? '#2c3145' : '#3f465d';
      const snow = eave - 5 - Math.round(Math.sin(x / 6) * 1.5 + Math.sin(x / 2.3));
      if (y < snow) g.fillStyle = y > snow - 3 ? '#c6d6e0' : '#ffffff';
      if (y === eave) g.fillStyle = '#23283a';
      g.fillRect(cx + x, y, 1, 1);
    }
  }
  rect(g, '#ffffff', cx - 34, 2, 68, 4);
  rect(g, '#23283a', cx - 21, 37, 42, 15);
  rect(g, '#2f7d6b', cx - 20, 38, 40, 13);
  rect(g, '#1a1c30', cx - 19, 39, 38, 11);
  return outline(c, '#23283a');
}
export function stoneLamp() {
  const [c, g] = canvas(16, 30);
  rect(g, '#8893a3', 2, 5, 12, 3);
  rect(g, '#ffffff', 3, 3, 10, 2);
  rect(g, '#ffffff', 6, 1, 4, 2);
  rect(g, '#6d7788', 4, 8, 8, 7);
  rect(g, '#23283a', 6, 9, 4, 5);
  rect(g, '#8893a3', 3, 15, 10, 2);
  rect(g, '#6d7788', 6, 17, 4, 8);
  rect(g, '#9aa4b3', 6, 17, 1, 8);
  rect(g, '#8893a3', 3, 25, 10, 5);
  return outline(c, '#2a2f45');
}
// 얼어붙은 폭포
export function icefall(seed) {
  const rnd = rng(seed);
  const [c, g] = canvas(130, 104);
  const edge = Array.from({ length: 130 }, (_, x) => 10 + (Math.abs(x - 65) / 65) ** 2.4 * 92 + Math.sin(x / 5) * 2 + Math.sin(x / 11) * 5);
  for (let x = 0; x < 130; x++)
    for (let y = Math.round(edge[x]); y < 104; y++) {
      const bed = y + Math.sin(x / 13) * 6 + Math.sin(x / 4.3) * 2;
      const v = Math.sin(x / 7 + Math.floor(bed / 17) * 1.7) + Math.sin((x + y) / 9);
      g.fillStyle = y < edge[x] + 4 ? '#ffffff' : ((bed % 17) + 17) % 17 < 2 && v > -0.9 ? '#454b60' : v > 0.5 + (bayer(x, y) - 0.5) * 0.8 ? '#77809a' : '#5b6379';
      g.fillRect(x, y, 1, 1);
    }
  for (let i = 0; i < 40; i++) {
    const x = 40 + Math.floor(rnd() * 50), mid = 1 - Math.abs(x - 65) / 26;
    const top = edge[x] + rnd() * 6, len = 30 + mid * 62 * (0.6 + rnd() * 0.5);
    for (let y = 0; y < len && top + y < 104; y++) {
      g.fillStyle = y % 17 < 2 || rnd() < 0.1 ? '#ffffff' : i % 3 ? '#a9dbe8' : '#7fbdd4';
      g.fillRect(x, Math.round(top + y), y < len * 0.7 ? 2 : 1, 1);
    }
  }
  return c;
}
export function summitStone() {
  const [c, g] = canvas(58, 52);
  for (let y = 0; y < 52; y++) {
    const half = 25 - Math.max(0, 14 - y) * 0.9 + Math.sin(y / 4) * 1.4 + (y > 44 ? 3 : 0);
    for (let x = -Math.round(half); x <= half; x++) {
      const v = x / half + Math.sin(y / 3 + x / 6) * 0.25 + (bayer(x + 60, y) - 0.5) * 0.4;
      g.fillStyle = y < 4 ? '#ffffff' : v < -0.4 ? '#aeb7c5' : v < 0.55 ? '#939daf' : '#69738a';
      g.fillRect(29 + x, y, 1, 1);
    }
  }
  return outline(c, '#2a2f45');
}
export function cairn(seed) {
  const rnd = rng(seed);
  const [c, g] = canvas(26, 34);
  let y = 34, w = 22;
  while (y > 5 && w > 3) {
    const h = 3 + Math.floor(rnd() * 3), x = Math.round(13 - w / 2 + (rnd() - 0.5) * 2);
    rect(g, '#5d667a', x, y - h, w, h);
    rect(g, '#8893a3', x + 1, y - h, w - 2, 2);
    rect(g, '#ffffff', x + 1, y - h, Math.max(1, w - 4), 1);
    y -= h;
    w -= 2 + Math.floor(rnd() * 2);
  }
  return outline(c, '#2a2f45');
}
export function cameraPost() {
  const [c, g] = canvas(17, 27);
  rect(g, '#4b2f20', 7, 12, 3, 15);
  rect(g, '#6b4329', 0, 0, 17, 13);
  rect(g, '#ffffff', 0, 0, 17, 2);
  rect(g, '#f6f1e4', 3, 5, 11, 6);
  rect(g, '#f6f1e4', 6, 4, 4, 1);
  rect(g, '#6b4329', 7, 6, 4, 4);
  rect(g, '#f6f1e4', 8, 7, 2, 2);
  return outline(c, '#2f1d16');
}
export function block(kind) {
  const [c, g] = canvas(16, 13);
  if (kind === 'forest') {
    rect(g, '#6a4634', 1, 3, 13, 9);
    rect(g, '#8a5f45', 1, 5, 13, 2);
    rect(g, '#4b2f26', 1, 10, 13, 2);
    rect(g, '#d9b98a', 10, 4, 5, 8);
    rect(g, '#a67a4f', 11, 6, 3, 4);
    rect(g, '#d9b98a', 12, 7, 1, 2);
    rect(g, '#ffffff', 1, 1, 12, 3);
    rect(g, '#c6d6e0', 2, 4, 3, 1);
  } else {
    const [a, b, d] = kind === 'ridge' ? ['#9db8cc', '#6f8aa6', '#4f6485'] : ['#959daf', '#6d7488', '#4a5066'];
    rect(g, b, 1, 5, 14, 8);
    rect(g, b, 3, 2, 10, 4);
    rect(g, a, 3, 4, 5, 5);
    rect(g, d, 10, 6, 5, 7);
    rect(g, d, 4, 11, 8, 2);
    rect(g, '#ffffff', 3, 0, 10, 3);
    rect(g, '#ffffff', 2, 2, 5, 2);
    if (kind === 'ridge') rect(g, '#e6f6fb', 11, 5, 1, 5);
  }
  return outline(c, '#23283a');
}

// ── 겨울잠 자는 동물, 새, 토끼 ─────────────────────────
const CREATURES = {
  squirrel: [{ a: '#b5713a', b: '#8a4f28', c: '#e9c79a', k: '#2a1c1c' }, ['...bbb......', '..baaab.aa..', '..baabbaaaa.', '..bab.aakaaa', '..baaaaaaac.', '...bbaaccc..']],
  badger: [{ a: '#6f6a72', b: '#4d4852', c: '#f1ece2', k: '#24202a' }, ['.....bbbb......', '...bbaaaabb....', '..baaaaaaaabcc.', '.baaaaaaaaaakkc', '.bbaaaaaabacccc', '..bbbbbbbbbbb..']],
  frog: [{ a: '#7a9a4a', b: '#54703a', c: '#d9d38a', k: '#22261c' }, ['..aa....', '.akaaa..', 'aaaaaab.', 'cccaabbb', '.bb..bbb']],
  snake: [{ a: '#9a8a4a', b: '#6a5a34', c: '#d9c27a', k: '#22201c' }, ['...aaaa...', '.aabbbbaa.', 'abb.aa.bba', 'ab.akca.ba', 'aab.bb.baa', '.aaaaaaaa.']],
  hare: [{ a: '#ffffff', b: '#c6d6e0', k: '#2a2430', p: '#e6a8a0' }, ['.k.k......', '.a.a......', '.aba......', 'aaaa......', 'akaaaaaa..', 'paaaaaaaa.', '.aaaaaaaab', '.ab..aaab.']],
  hareRun: [{ a: '#ffffff', b: '#c6d6e0', k: '#2a2430', p: '#e6a8a0' }, ['..kk......', '...aa.....', 'aaaaa.....', 'akaaaaaaa.', 'paaaaaaaab', '.aa...aaaa', 'aa.....aa.']],
  crow: [{ a: '#232538', b: '#3d425e', k: '#d9a13a' }, ['.aa......', 'kaaa.....', '..aaaba..', '..aabbbaa', '...aaaa.a', '...a.a...']],
  crowUp: [{ a: '#232538', b: '#3d425e', k: '#d9a13a' }, ['....aa....', '....aba...', '.aa.abba..', 'kaaaaaaaa.', '...aaaaaaa']],
  crowDown: [{ a: '#232538', b: '#3d425e', k: '#d9a13a' }, ['.aa.......', 'kaaaaaaaa.', '...abbaaaa', '...abba...', '....ab....', '....a.....']],
};
const creatures = new Map();
export function creature(name) {
  if (!creatures.has(name)) {
    const [pal, rows] = CREATURES[name];
    const [c, g] = canvas(Math.max(...rows.map((r) => r.length)), rows.length);
    rows.forEach((row, y) => [...row].forEach((ch, x) => pal[ch] && rect(g, pal[ch], x, y, 1, 1)));
    creatures.set(name, c);
  }
  return creatures.get(name);
}

// ── 등산객 ─────────────────────────────────────────
const [body, bg] = canvas(72, 72);
const OX = 36, OY = 56; // 발밑 가운데

function line(c, x0, y0, x1, y1, t = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  bg.fillStyle = c;
  const o = (t - 1) >> 1;
  for (let i = 0; i <= n; i++) bg.fillRect(Math.round(x0 + ((x1 - x0) * i) / n) - o, Math.round(y0 + ((y1 - y0) * i) / n) - o, t, t);
}
const dot = (c, x, y, w = 1, h = 1) => rect(bg, c, x, y, w, h);

function pose(s, time, look) {
  const p = { lean: 0, down: 0, feet: [[2.5, 0], [-2.5, 0]], hands: [[4, 9], [-2, 9]], head: 0 };
  const w = s.x * ((Math.PI * 2) / 25) * s.face;
  if (s.pit) {
    const t = s.pit.t;
    if (t < 0.22) return { ...p, feet: [[4, -4], [-4, -2]], hands: [[7, -6], [-6, -7]] };
    if (t < 0.6) return { ...p, down: 5, lean: 3, feet: [[5, 0], [-5, 0]], hands: [[6, 10], [1, 11]], head: 1 };
    const k = Math.sin(t * 22);
    return { ...p, lean: 2, feet: [[3, -3 + k * 3], [0, -3 - k * 3]], hands: [[6, -5 + k * 3], [6, -5 - k * 3]] };
  }
  if (s.phase === 'win' || (s.top && s.stun > 0.9)) {
    const k = Math.sin(time * 9);
    return { ...p, down: k > 0 ? 0 : 1, hands: [[6, -9 + k * 1.5], [-6, -9 - k * 1.5]] };
  }
  if (s.stun > 0.05 && !s.top) return { ...p, down: 5, lean: 5, feet: [[-1, 0], [-6, 0]], hands: [[8, 9], [6, 10]], head: 1 };
  if (!s.ground) return s.vy > 20
    ? { ...p, lean: 1, feet: [[5, -6], [-5, -2]], hands: [[6, -1], [-6, 3]] }
    : { ...p, lean: 0, feet: [[4, -1], [-4, -4]], hands: [[6, -4], [-6, -3]] };
  if (look.land > 0) return { ...p, down: 3, lean: 1, feet: [[4, 0], [-4, 0]], hands: [[6, 7], [-5, 6]] };
  if (s.brace) {
    const k = Math.sin(time * 26) * 0.5;
    return { ...p, down: 6, lean: 4 + k, feet: [[5, 0], [-4, 0]], hands: [[7, 0], [6, 2]], head: 1 };
  }
  if (s.moving) {
    const against = Math.min(1, s.gust) * (s.face > 0 ? 4 : -1);
    const f = (a) => [Math.sin(a) * 6, -Math.max(0, Math.cos(a)) * 3.4];
    const slip = s.zone?.type === 'ice' && !s.has.crampon;
    if (slip) {
      const k = time * 24;
      return { ...p, down: 1, lean: -2, feet: [f(k), f(k + Math.PI)], hands: [[6, 1 + Math.sin(k) * 3], [-6, 1 - Math.sin(k) * 3]] };
    }
    return { ...p, down: Math.abs(Math.sin(w)) > 0.7 ? 1 : 0, lean: 1.5 + against, feet: [f(w), f(w + Math.PI)], hands: [[2.5 - Math.sin(w) * 5, 8 - Math.abs(Math.sin(w)) * 1.5], [1 + Math.sin(w) * 5, 8 - Math.abs(Math.sin(w)) * 1.5]] };
  }
  const breath = Math.sin(time * 2.4) > 0 ? 1 : 0;
  if (look.photo > 0) return { ...p, hands: [[8, -3], [7, -2]] };
  return { ...p, down: breath * 0.6, hands: [[3, 9], [-2, 9]] };
}

export function drawHiker(g, px, py, s, time, look = {}) {
  const { has } = s;
  const p = pose(s, time, look);
  bg.clearRect(0, 0, 72, 72);
  const shiver = s.warm < 35 && s.phase === 'play' && Math.sin(time * 70) > 0 ? 1 : 0;
  const n = Object.keys(has).length;

  const hipX = OX + (s.moving ? -1 : 0), hipY = OY - 11 + p.down;
  const neckX = hipX + p.lean, neckY = hipY - 11;
  const at = (row) => neckX + ((hipX - neckX) * row) / 11;

  // 옷: 배낭에 있는 것만 입는다
  const coat = has.jacket ? ['#f8d84e', '#e0ab2c', '#a8701f'] : has.warm ? ['#ea5a41', '#c93a2c', '#8f2430'] : ['#9aa6ba', '#78859e', '#566079'];
  const thick = has.warm ? 1 : 0;
  const pants = ['#47507a', '#343b60', '#272c4a'];

  const leg = ([fx, fy], tone, front) => {
    const x1 = OX + fx, y1 = OY - 3 + fy;
    const dx = x1 - hipX, dy = y1 - hipY;
    const d = Math.min(9.8, Math.hypot(dx, dy)) || 1;
    const a = Math.atan2(dy, dx) - Math.acos(Math.min(1, d / 10));
    const kx = hipX + Math.cos(a) * 5, ky = Math.min(OY - 2, hipY + Math.sin(a) * 5);
    line(tone, hipX, hipY, kx, ky, 4);
    line(tone, kx, ky, x1, y1, 3);
    if (has.gaiter) line(front ? '#38a898' : '#1d6a62', kx + (x1 - kx) * 0.35, ky + (y1 - ky) * 0.35, x1, y1, 4);
    const shoe = has.boots ? ['#9a6238', '#5a3726'] : ['#f2f4f8', '#6f9fd0'];
    dot(shoe[0], x1 - 2, y1, 6, 2);
    dot(shoe[1], x1 - 2, y1 + 2, 6, 1);
    if (has.boots) dot(shoe[0], x1 - 2, y1 - 1, 3, 1);
    if (has.crampon) for (const i of [-2, 0, 2]) dot('#dfe6ee', x1 + i, y1 + 3);
  };
  const arm = ([hx, hy], tone, front) => {
    const sx = at(2) + (front ? 0 : 1), sy = neckY + 3;
    const x1 = sx + hx, y1 = sy + hy;
    const mx = (sx + x1) / 2 - 1.2, my = (sy + y1) / 2 + 0.8;
    line(tone, sx, sy, mx, my, 3);
    line(tone, mx, my, x1, y1, 3);
    dot(has.gloves ? '#4a5588' : '#f0bd94', x1 - 1, y1 - 1, 3, 3);
    return [x1, y1];
  };

  arm(p.hands[1], coat[2], false);
  leg(p.feet[1], pants[2], false);

  // 배낭: 챙긴 만큼 커진다
  const bw = 5 + Math.min(5, Math.round(n * 0.6)), bh = 9 + Math.min(6, Math.round(n * 0.7));
  const bx = Math.round(at(4) - 4 - bw), by = Math.round(neckY + 10 - bh * 0.85);
  dot('#2f7d6b', bx, by, bw + 1, bh);
  dot('#4aa38c', bx, by, bw + 1, 2);
  dot('#4aa38c', bx, by, 1, bh - 1);
  dot('#1f5a4e', bx + 1, by + 5, bw, 1);
  dot('#1f5a4e', bx, by + bh - 1, bw + 1, 1);
  dot('#f2c230', bx + 2, by + 5, 1, 2);
  if (has.thermos) {
    dot('#8fc6dc', bx - 2, by + bh - 7, 2, 6);
    dot('#cfd6e0', bx - 2, by + bh - 8, 2, 1);
  }

  leg(p.feet[0], pants[0], true);
  dot(pants[1], hipX - 2, hipY - 1, 5, 3);

  // 몸통
  for (let r = 0; r < 12; r++) {
    const x = Math.round(at(r)), y = Math.round(neckY + r);
    const half = 4 + thick;
    dot(coat[1], x - half, y, half * 2, 1);
    dot(coat[0], x + half - 3, y, 2, 1);
    dot(coat[2], x - half, y, 2, 1);
    if (has.warm && !has.jacket && r % 3 === 2) dot(coat[2], x - half, y, half * 2, 1);
    if (has.jacket && r > 1) dot('#d8412f', x + 1, y);
    if (r > 0 && r < 9) dot('#1f5a4e', x - 2 + Math.floor(r / 4), y, 1, 1);
  }
  dot(coat[2], at(11) - 4 - thick, neckY + 11, 8 + thick * 2, 1);

  // 머리
  const hx = Math.round(neckX + p.lean * 0.35) + shiver, hy = Math.round(neckY - 8 + p.head);
  const cold = s.warm < 35;
  dot('#f3c6a0', hx - 3, hy, 8, 8);
  dot('#d99a78', hx - 3, hy + 6, 7, 2);
  dot('#f3c6a0', hx + 5, hy + 3, 1, 2);
  dot(cold ? '#a8b8d8' : '#e88a78', hx + 2, hy + 5, 2, 1);
  const blink = time % 3.7 < 0.12 || s.stun > 0.05 || s.brace;
  dot('#2a2430', hx + 3, hy + (blink ? 4 : 3), 1, blink ? 1 : 2);
  if (has.hat) {
    dot('#3f8a74', hx - 4, hy - 4, 9, 5);
    dot('#3f8a74', hx - 3, hy - 5, 7, 1);
    dot('#5aa88f', hx, hy - 4, 3, 3);
    dot('#1f5a4e', hx - 4, hy - 3, 2, 4);
    dot('#f6f1e4', hx - 4, hy, 9, 2);
    dot('#d3c4a2', hx - 3, hy + 1, 1, 1);
    dot('#d3c4a2', hx, hy + 1, 1, 1);
    dot('#d3c4a2', hx + 3, hy + 1, 1, 1);
    dot('#f6f1e4', hx - 1, hy - 8, 3, 3);
  } else {
    dot('#3a2b2e', hx - 4, hy - 2, 8, 3);
    dot('#3a2b2e', hx - 4, hy, 3, 5);
    dot('#5a4446', hx - 1, hy - 2, 3, 1);
    dot('#3a2b2e', hx + 3, hy - 1, 2, 2);
    dot(cold ? '#d8705f' : '#e3a683', hx - 1, hy + 3, 2, 2);
  }
  if (has.jacket && !has.hat) {
    dot(coat[1], hx - 5, hy + 1, 2, 7);
    dot(coat[2], hx - 5, hy + 6, 3, 2);
  }
  if (has.neck) {
    dot('#38a898', hx - 4, hy + 6, 9, 3);
    dot('#f6f1e4', hx - 2, hy + 7, 1, 1);
    dot('#f6f1e4', hx + 1, hy + 7, 1, 1);
    let tx = hx - 4, ty = hy + 7;
    const blow = 0.5 + Math.min(1.4, Math.abs(s.vx) / 66 + s.gust);
    for (let i = 0; i < 6; i++) {
      tx -= 1.6 * Math.min(1, blow);
      ty += (1.3 - blow) * 1.1 + Math.sin(time * 9 - i * 0.9) * 0.7 * blow;
      dot(i % 2 ? '#38a898' : '#1d6a62', tx, ty, 2, 3);
    }
  }
  if (has.lantern) {
    dot('#8f2430', hx - 4, hy + (has.hat ? 0 : 1), 9, 1);
    dot('#4d5568', hx + 4, hy - 1, 3, 3);
    dot(s.light === 'lantern' ? '#fffbe0' : '#cfd6e0', hx + 6, hy - 1, 1, 3);
  }

  const [ax, ay] = arm(p.hands[0], coat[0], true);
  if (has.pole && !s.pit) line('#cfd6e0', ax + 1, ay - 2, ax + 3 + (s.moving ? 1 : 0), Math.min(OY, ay + 13), 1);
  if (s.light === 'phone' || look.photo > 0) {
    dot('#1a1c30', ax + 1, ay - 4, 2, 5);
    dot('#ffffff', ax + 3, ay - 3, 1, 2);
  }
  if (look.snow > 0) {
    dot('#ffffff', hx - 5, hy - 5, 11, 4);
    dot('#ffffff', hx - 3, hy - 7, 7, 2);
    dot('#c6d6e0', hx - 5, hy - 2, 11, 1);
    dot('#ffffff', bx - 1, by - 2, bw + 3, 3);
  }

  const done = outline(body);
  g.save();
  g.translate(px, py);
  g.scale(s.face, 1);
  if (s.phase === 'lose') {
    const k = Math.min(1, look.down ?? 1);
    g.translate(Math.round(k * 14), Math.round(-k * 5));
    g.rotate((-Math.PI / 2) * k);
  }
  g.drawImage(done, -OX - 1, -OY - 1);
  g.restore();
}
