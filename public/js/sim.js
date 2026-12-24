// 게임 규칙. 화면과 무관해서 Node에서 그대로 시험할 수 있다.
// 좌표: x는 산길을 따라 오른쪽이 정상, y는 위로 갈수록 크다. 1은 산길 1m.
// 코스는 실제 백련사(약 900m)에서 향적봉(1614m)까지 2.5km.

export const START_X = 60;
export const LEN = START_X + 2500;
export const T0 = 14 * 60 + 40;
export const SUNSET = 17 * 60 + 20;
const LOW = 900, HIGH = 1614;
const MIN_PER_SEC = 3;
const WALK = 66;
const GRAVITY = 540;
const JUMP = 184;
const PHONE_SEC = 8;
const GUST_EVERY = 10, GUST_AT = 6.4, GUST_WARN = 1;
const CRUMBLE = 0.8; // 눈처마를 밟고 무너지기까지
const DUMP_NEAR = 60, DUMP_SHAKE = 0.85, DUMP_LAND = 1.05;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function seedOf(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const zoneAt = (x) => (x < START_X + 800 ? 'forest' : x < START_X + 1620 ? 'stairs' : 'ridge');
const EXPOSED = { forest: 0.35, stairs: 0.7, ridge: 1.2 };

// 멈춰 서면 사진이 찍히는 자리. 별은 어두워진 뒤 내려올 때만.
export const SPOTS = [
  { key: 'icefall', name: '얼음폭포', x: START_X + 455 },
  { key: 'rime', name: '상고대 터널', x: START_X + 1735 },
  { key: 'stars', name: '능선의 별', x: START_X + 2060, night: true },
];

const BAG = {
  forest: ['gap', 'gap', 'gap', 'rock', 'rock', 'ice', 'ice', 'dump', 'dump', 'drift'],
  stairs: ['gap', 'gap', 'gap', 'rock', 'rock', 'rock', 'dump', 'dump', 'ice', 'drift'],
  ridge: ['cornice', 'cornice', 'drift', 'rock', 'gap'],
};

// 측정 주가 같으면 산길도 같다. 새 주가 나오면 산길도 바뀐다.
export function makeTrail(seed) {
  const rnd = rng(seed);
  const bags = { forest: [], stairs: [], ridge: [] };
  const draw = (zone) => {
    const bag = bags[zone];
    if (!bag.length) {
      bag.push(...BAG[zone]);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (zone === 'ridge') bag.push(...bag.splice(bag.indexOf('cornice'), 1)); // 능선은 눈처마부터
    }
    return bag.pop();
  };
  const things = [];
  const intro = ['rock', 'gap', 'ice', 'dump'];
  let x = START_X + 130, dumps = 0;
  while (x < LEN - 150) {
    const type = intro.shift() ?? draw(zoneAt(x));
    const w = { gap: 22 + Math.floor(rnd() * 6), rock: 10, drift: 66 + Math.floor(rnd() * 36), ice: 56 + Math.floor(rnd() * 28), dump: 8, cornice: 30 }[type];
    const spot = SPOTS.find((p) => x + w > p.x - 46 && x < p.x + 46);
    if (spot) x = spot.x + 48;
    const t = { type, x, x2: x + w, zone: zoneAt(x) };
    if (type === 'dump') t.way = dumps++ % 2 ? -1 : 1; // 번갈아 오를 때, 내려올 때 쏟아진다
    things.push(t);
    x += w + 72 + Math.floor(rnd() * 48);
  }

  const heights = new Float32Array(LEN + 700);
  const phase = rnd() * 10;
  let y = 0;
  for (let i = 0; i < heights.length; i++) {
    if (i > START_X + 30 && i < LEN - 26) {
      const base = { forest: 0.2, stairs: 0.4, ridge: 0.27 }[zoneAt(i)];
      let slope = base + 0.17 * Math.sin(i / 83 + phase) + 0.1 * Math.sin(i / 31 + phase * 2);
      for (const t of things) {
        if (t.type === 'drift') continue;
        const d = i < t.x ? t.x - i : i > t.x2 ? i - t.x2 : 0;
        if (d < 34) slope *= t.type === 'ice' ? 0.75 : (d / 34) * 0.9;
      }
      for (const p of SPOTS) if (Math.abs(i - p.x) < 36) slope *= 0.25;
      y += Math.max(0, slope);
    } else if (i > LEN + 74) y -= 0.55 + 0.25 * Math.sin(i / 23);
    heights[i] = y;
  }
  return { things, heights, pits: things.filter((t) => t.type === 'gap' || t.type === 'cornice') };
}

export const heightAt = (trail, x) => trail.heights[clamp(Math.round(x), 0, trail.heights.length - 1)];
export const altitudeAt = (trail, x) => Math.round(LOW + (HIGH - LOW) * clamp(heightAt(trail, x) / heightAt(trail, LEN), 0, 1));
// 지금 뚫려 있는 틈. 눈처마는 무너진 뒤에만 틈이다.
export const gapAt = (trail, x, fallen) => trail.pits.find((g) => x > g.x && x < g.x2 && (g.type === 'gap' || fallen?.has(g))) ?? null;

export function newGame(trail, items) {
  return {
    trail,
    has: Object.fromEntries(items.map((k) => [k, true])),
    phase: 'play',
    t: 0, clock: T0, rate: 1, dark: 0, gust: 0, expo: EXPOSED.forest,
    x: START_X, y: heightAt(trail, START_X), vx: 0, vy: 0, face: 1, ground: true,
    warm: 100, stun: 0, safe: 0, still: 0, brace: false, coyote: 0, buffer: 0, passing: null, moving: false,
    pit: null, zone: null, area: 'forest', over: null,
    top: false, topClock: null, thermosUsed: false, foodUsed: false,
    phone: items.includes('battery') ? 90 : PHONE_SEC, light: 'none',
    fallen: new Set(), crumble: new Map(), dumps: new Map(), photos: [],
    falls: 0, trips: 0, buried: 0, damage: {}, steps: [], lastStep: START_X, events: [],
  };
}

function hurt(s, amount, why) {
  s.warm -= amount;
  s.damage[why] = (s.damage[why] ?? 0) + amount;
}
const accidentCause = (s, why) => (s.dark > 0.5 && !s.has.lantern ? 'dark' : why);

function fallInto(s, gap) {
  s.falls++;
  hurt(s, 20, accidentCause(s, 'fall'));
  const to = s.face > 0 ? gap.x2 + 7 : gap.x - 7;
  s.pit = { t: 0, x0: clamp(s.x, gap.x + 7, gap.x2 - 7), y0: s.y, x1: to, y1: heightAt(s.trail, to), hit: false };
  s.vx = s.vy = 0;
  s.over = null;
  s.events.push({ type: 'fall', x: (gap.x + gap.x2) / 2 });
}

// 틈에 떨어져 바닥을 치고 기어오르는 동안
function climb(s, dt) {
  const p = s.pit;
  p.t += dt;
  const floor = p.y1 - 40;
  if (p.t < 0.22) s.y = p.y0 + (floor - p.y0) * (p.t / 0.22);
  else if (p.t < 0.6) {
    s.y = floor;
    if (!p.hit) {
      p.hit = true;
      s.events.push({ type: 'thud', x: s.x });
    }
  } else {
    const u = Math.min(1, (p.t - 0.6) / 0.55);
    s.y = floor + (p.y1 - floor) * Math.min(1, u * 1.25);
    s.x = p.x0 + (p.x1 - p.x0) * Math.max(0, (u - 0.45) / 0.55);
    if (u >= 1) {
      s.x = p.x1;
      s.y = p.y1;
      s.pit = null;
      s.ground = true;
      s.stun = 0.12;
      s.safe = 0.9;
      return;
    }
  }
  if (p.t < 0.22) s.x += (p.x0 - s.x) * Math.min(1, dt * 14);
}

export function lightRadius(s) {
  return s.light === 'lantern' ? 128 : s.light === 'phone' ? 66 : 32;
}

export function step(s, input, dt) {
  if (s.phase !== 'play') return;
  const { trail, has } = s;
  s.t += dt;
  s.clock += dt * MIN_PER_SEC * s.rate;
  const wasDark = s.dark;
  s.dark = clamp((s.clock - (SUNSET - 6)) / 26, 0, 1);

  const area = zoneAt(s.x);
  if (area !== s.area) {
    s.area = area;
    s.events.push({ type: 'area', area });
  }
  s.expo += (EXPOSED[area] - s.expo) * Math.min(1, dt * 0.8);
  const cycle = s.t % GUST_EVERY;
  s.gust = cycle > GUST_AT ? Math.sin(((cycle - GUST_AT) / (GUST_EVERY - GUST_AT)) * Math.PI) * s.expo : 0;
  const crossed = (at) => cycle >= at && cycle - dt < at;
  if (crossed(GUST_AT - GUST_WARN)) s.events.push({ type: 'gustWarn', expo: s.expo });
  if (crossed(GUST_AT)) s.events.push({ type: 'gust', expo: s.expo });

  s.stun = Math.max(0, s.stun - dt);
  s.safe = Math.max(0, s.safe - dt);
  const dir = s.pit || s.stun > 0 ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);
  s.still = !dir && s.ground && !s.pit && s.stun <= 0 ? s.still + dt : 0;
  s.brace = s.still > 0.12 && s.gust > 0.12; // 멈추면 저절로 몸을 웅크린다

  // 체온
  const worn = (has.warm ? 0.24 : 0) + (has.gloves ? 0.09 : 0) + (has.hat ? 0.08 : 0) + (has.neck ? 0.07 : 0) + (has.hotpack ? 0.26 : 0);
  hurt(s, dt * 0.27 * (1 - Math.min(0.62, worn)) * (1 + 0.4 * s.dark), 'cold');
  if (s.gust) hurt(s, dt * s.gust * 1.25 * (has.jacket ? 0.35 : 1) * (s.brace ? 0.25 : 1), 'wind');
  if (s.warm < 36 && s.warm > 0 && has.thermos && !s.thermosUsed) {
    s.thermosUsed = true;
    s.warm += 34;
    s.events.push({ type: 'thermos' });
  }

  // 불빛
  if (has.lantern) s.light = s.dark > 0.25 ? 'lantern' : 'none';
  else if (s.dark > 0.55 && s.phone > 0) {
    if (s.light !== 'phone') s.events.push({ type: 'phoneOn' });
    s.light = 'phone';
    s.phone -= dt;
    if (s.phone <= 0) {
      s.light = 'none';
      s.events.push({ type: 'phoneOff' });
    }
  }
  if (wasDark < 0.3 && s.dark >= 0.3) s.events.push({ type: 'dusk' });

  if (s.pit) climb(s, dt);
  else move(s, input, dir, dt);
  hazards(s, dt);
  photos(s);

  if (!s.top && s.x >= LEN) {
    s.top = true;
    s.topClock = s.clock;
    s.stun = 2.4;
    s.vx = 0;
    if (has.food) s.foodUsed = true;
    s.photos.push({ key: 'summit', name: '향적봉 1614m', clock: s.clock });
    s.events.push({ type: 'summit' });
  }
  if (s.top && s.x <= START_X) {
    s.phase = 'win';
    s.events.push({ type: 'win' });
  } else if (s.warm <= 0 && !s.pit) {
    s.warm = 0;
    s.phase = 'lose';
    s.events.push({ type: 'lose' });
  }
  s.warm = Math.max(s.warm, 0);
}

function move(s, input, dir, dt) {
  const { trail, has } = s;
  s.buffer = input.jump ? 0.13 : Math.max(0, s.buffer - dt);
  if (dir) s.face = dir;
  s.moving = !!dir;

  const on = s.ground ? trail.things.find((t) => s.x > t.x && s.x < t.x2) ?? null : null;
  let speed = WALK * (has.boots ? 1.05 : 1) * (s.foodUsed ? 1.1 : 1);
  const uphill = ((heightAt(trail, s.x + 6) - heightAt(trail, s.x - 6)) / 12) * (dir || 1);
  if (s.ground && uphill > 0.12) speed *= has.pole ? 0.96 : 0.84;
  if (on?.type === 'drift') {
    speed *= has.gaiter ? 0.86 : 0.52;
    hurt(s, dt * (has.gaiter ? 0.2 : 1.2), 'drift');
    if (s.zone !== on) s.events.push({ type: 'drift' });
  }
  const slippery = on?.type === 'ice' && !has.crampon;
  if (on?.type === 'ice' && s.zone !== on) s.events.push({ type: slippery ? 'slip' : 'grip' });
  s.zone = on;

  // 바람은 정상 쪽에서 분다. 오를 때는 맞바람, 내려올 때는 등바람.
  const push = s.brace ? 0 : s.gust * (has.jacket ? 15 : 22) * (s.vx < 0 ? 0.4 : 1) * (s.ground ? 1 : 0.5);
  const target = dir * speed - (slippery ? 34 : 0) - (dir || !s.ground ? push : 0);
  const grip = slippery ? 60 : s.ground ? 640 : 330;
  s.vx += clamp(target - s.vx, -grip * dt, grip * dt);
  s.x = clamp(s.x + s.vx * dt, 40, LEN + 50);

  s.coyote = s.ground ? 0.09 : Math.max(0, s.coyote - dt);
  if (s.buffer > 0 && s.coyote > 0 && s.stun <= 0) {
    s.vy = JUMP;
    s.ground = false;
    s.coyote = s.buffer = 0;
    s.events.push({ type: 'jump' });
  }

  const gap = gapAt(trail, s.x, s.fallen);
  const h = heightAt(trail, s.x);
  if (s.ground) {
    if (gap) {
      s.ground = false;
      s.vy = Math.min(s.vy, 0);
    } else s.y = h;
  }
  if (!s.ground) {
    s.vy -= GRAVITY * dt;
    s.y += s.vy * dt;
    if (gap) s.over = gap;
    if (gap && s.y < h - 12) return fallInto(s, gap);
    if (!gap && s.vy <= 0 && s.y <= h) {
      if (s.over && h - s.y > 9) return fallInto(s, s.over);
      s.y = h;
      s.vy = 0;
      s.ground = true;
      s.over = null;
      s.events.push({ type: 'land' });
    }
  }

  if (s.ground && Math.abs(s.x - s.lastStep) > 11) {
    s.lastStep = s.x;
    s.steps.push(Math.round(s.x));
    if (s.steps.length > 700) s.steps.shift();
    s.events.push({ type: 'step' });
  }
}

function hazards(s, dt) {
  const { trail, has } = s;

  // 바위와 통나무
  const rock = trail.things.find((t) => t.type === 'rock' && Math.abs(s.x - (t.x + 5)) < 7);
  if (rock && rock !== s.passing && !s.pit && !s.safe && s.y < heightAt(trail, rock.x + 5) + 7) {
    s.trips++;
    s.passing = rock;
    hurt(s, 8, accidentCause(s, 'trip'));
    s.stun = 0.5;
    s.vx = 0;
    s.events.push({ type: 'trip', x: s.x });
  }
  if (s.passing && Math.abs(s.x - (s.passing.x + 5)) > 14) s.passing = null;

  // 눈처마: 밟으면 금이 가고 곧 무너진다. 무너진 자리는 내려올 때도 틈이다.
  for (const c of trail.pits) {
    if (c.type !== 'cornice' || s.fallen.has(c)) continue;
    let t = s.crumble.get(c);
    if (t === undefined) {
      if (!s.ground || s.pit || s.x <= c.x || s.x >= c.x2) continue;
      t = 0;
      s.events.push({ type: 'crack', x: (c.x + c.x2) / 2 });
    }
    t += dt;
    s.crumble.set(c, t);
    if (t >= CRUMBLE) {
      s.fallen.add(c);
      s.events.push({ type: 'crumble', x: (c.x + c.x2) / 2 });
    }
  }

  // 나무에서 쏟아지는 눈: 가지가 떨리면 멈춰 기다린다
  for (const t of trail.things) {
    if (t.type !== 'dump') continue;
    let at = s.dumps.get(t);
    if (at === undefined) {
      const ahead = (t.x + 4 - s.x) * t.way;
      if (t.way !== (s.top ? -1 : 1) || ahead < 0 || ahead > DUMP_NEAR) continue;
      at = 0;
      s.events.push({ type: 'dumpShake', x: t.x + 4 });
    }
    if (at >= DUMP_LAND) continue;
    at += dt;
    s.dumps.set(t, at);
    if (at >= DUMP_SHAKE && at - dt < DUMP_SHAKE) s.events.push({ type: 'dumpFall', x: t.x + 4 });
    if (at >= DUMP_LAND) {
      const hit = Math.abs(s.x - (t.x + 4)) < 14 && !s.pit;
      s.events.push({ type: 'dumpLand', x: t.x + 4, hit });
      if (hit) {
        s.buried++;
        hurt(s, has.hat ? 8 : 13, accidentCause(s, 'dump'));
        s.stun = 0.8;
        s.vx = 0;
      }
    }
  }
}
export const dumpAt = (s, t) => s.dumps.get(t);
export const DUMP = { shake: DUMP_SHAKE, land: DUMP_LAND };

function photos(s) {
  if (s.still < 0.7) return;
  for (const p of SPOTS) {
    if (Math.abs(s.x - p.x) > 18 || s.photos.some((q) => q.key === p.key)) continue;
    if (p.night && (s.dark < 0.6 || !s.top)) continue;
    s.photos.push({ key: p.key, name: p.name, clock: s.clock });
    s.events.push({ type: 'photo', key: p.key, name: p.name });
  }
}

// 가장 크게 다친 이유 가운데, 배낭에 없던 물건으로 막을 수 있던 것
const REMEDY = { dark: ['lantern'], wind: ['jacket'], drift: ['gaiter'], dump: ['hat'], cold: ['warm', 'hotpack', 'gloves', 'hat', 'neck'] };
export function lossReason(s) {
  const ranked = Object.entries(s.damage).sort((a, b) => b[1] - a[1]);
  for (const [why, amount] of ranked) {
    const missing = REMEDY[why]?.find((k) => !s.has[k]);
    if (missing && amount >= 14) return { why, missing };
  }
  return { why: ranked[0]?.[0] ?? 'cold', missing: null };
}

export const clockText = (min) => `${Math.floor(min / 60) % 24}:${String(Math.floor(min % 60)).padStart(2, '0')}`;

// 첫 화면에서 혼자 걷는 등산객, 그리고 시험에 쓰는 길잡이
export function autopilot(s, reach = 6) {
  const dir = s.top ? -1 : 1;
  const input = { right: dir > 0, left: dir < 0, jump: false };
  for (const t of s.trail.things) {
    const edge = dir > 0 ? t.x - s.x : s.x - t.x2;
    const pit = t.type === 'gap' || (t.type === 'cornice' && s.fallen.has(t));
    if ((pit || t.type === 'rock') && edge >= 0 && edge < reach) input.jump = true;
    if (t.type === 'dump') {
      const at = s.dumps.get(t);
      if (at !== undefined && at < DUMP_LAND && edge > 12 && edge < 46) input.right = input.left = false;
    }
  }
  return input;
}
