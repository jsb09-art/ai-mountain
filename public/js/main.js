import { ITEMS, itemName } from './items.js';
import { makeTrail, newGame, step, seedOf, lossReason, clockText, heightAt, altitudeAt, autopilot, SPOTS, LEN, START_X } from './sim.js';
import { createView } from './render.js';
import { iconURL } from './sprites.js';
import * as sound from './sound.js';
import { esc, iga, eul, told as count, firsts, planks, source, marked, FAIR } from './words.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
const pic = (key, alt = '') => `<img src="${iconURL(key)}" alt="${alt}">`;

let week, trail, view;
let mode = 'title', game = null, ai = null, extra = null, album = [], packing = 0;
let hold = 0, slow = 0; // 부딪힐 때 잠깐 멈추고, 처음 겪는 위험은 천천히 보여 준다
const input = { left: false, right: false, jump: false };
const told = (key) => count(week, key);
const of = (key) => `AI ${week.ais.length}곳 중 ${told(key)}곳`;
const show = (...ids) => {
  for (const id of ['title', 'pack', 'hud', 'pad', 'end']) $(id).hidden = !ids.includes(id);
};

// 이번 주에 무사히 내려온 기록
const book = {
  read() {
    try {
      const b = JSON.parse(localStorage.getItem('stamps'));
      return b?.week === week.week ? b.done : {};
    } catch {
      return {};
    }
  },
  add(id, clock) {
    const done = this.read();
    if (done[id] === undefined || clock < done[id]) done[id] = Math.floor(clock);
    try {
      localStorage.setItem('stamps', JSON.stringify({ week: week.week, done }));
    } catch {}
  },
};

// ── 첫 화면 ───────────────────────────────────────
let walker;
function newWalker() {
  walker = newGame(trail, ['crampon', 'pole', 'boots', 'jacket', 'gloves', 'hat', 'neck', 'gaiter']);
  Object.assign(walker, { x: START_X + 1660, clock: 16 * 60 + 32, rate: 0.12, expo: 0.5 });
  walker.y = heightAt(trail, walker.x);
}
function showTitle() {
  mode = 'title';
  game = null;
  packing++;
  hush();
  show('title');
  $('planks').innerHTML = planks(week, iconURL, book.read(), clockText);
  $('firsts').innerHTML = firsts(week);
  $('week').innerHTML = source(week);
  newWalker();
  view.reset();
  sound.setMood('title');
}

// ── 짐 싸기: AI가 한 말에서 물건이 나와 배낭으로 들어간다 ─────────────
async function showPack(who) {
  const run = ++packing;
  sound.start();
  sound.play.tap();
  mode = 'pack';
  ai = who;
  extra = null;
  album = [];
  game = newGame(trail, []);
  show('pack');
  view.reset();
  sound.setMood('forest');
  $('who').textContent = ai.model === ai.name || /[가-힣]/.test(ai.name) ? `${ai.name}의 답변에서` : `${ai.name}의 답변에서 (${ai.model})`;
  $('ask').textContent = week.question;
  $('answer').innerHTML = $('bag').innerHTML = '';
  $('bagTitle').textContent = '배낭';
  $('go').focus({ preventScroll: true });
  if (!ai.items.length) {
    $('answer').innerHTML = '<p class="line">챙기라는 말이 없었습니다.</p>';
    $('bagTitle').textContent = '배낭이 비었습니다';
    return;
  }
  let packed = 0;
  const lines = ai.lines ?? ai.items.map((i) => ({ text: i.quote, keys: [i.key] }));
  for (const line of lines) {
    await wait(480);
    if (run !== packing) return;
    $('answer').insertAdjacentHTML('beforeend', `<p class="line">${marked(line)}</p>`);
    const p = $('answer').lastElementChild;
    p.scrollIntoView({ block: 'nearest' });
    await wait(380);
    for (const key of line.keys) {
      if (run !== packing) return;
      const from = p.querySelector(`[data-key="${key}"]`) ?? p;
      from.classList.add('got');
      $('bag').insertAdjacentHTML('beforeend', `<li class="in">${pic(key)}${itemName(key)}</li>`);
      const slot = $('bag').lastElementChild;
      if (!calm) await fly(key, from, slot.firstElementChild);
      if (run !== packing) return;
      game.has[key] = true;
      sound.play.pack(packed++);
      view.burst(game.x, game.y + 14, 5, { up: 30 });
      $('bagTitle').textContent = `배낭에 ${packed}가지`;
      await wait(70);
    }
  }
}
async function fly(key, from, to) {
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  to.style.visibility = 'hidden';
  const img = Object.assign(new Image(), { src: iconURL(key), className: 'fly', alt: '' });
  document.body.append(img);
  const x0 = a.left + a.width / 2 - 16, y0 = a.top - 6, x1 = b.left - 2, y1 = b.top - 2;
  try {
    await img.animate(
      [{ transform: `translate(${x0}px,${y0}px) scale(.6)` }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 26}px) scale(1.7)`, offset: 0.45 }, { transform: `translate(${x1}px,${y1}px) scale(.9)` }],
      { duration: 300, easing: 'ease-in-out' },
    ).finished;
  } catch {}
  img.remove();
  to.style.visibility = '';
}

// ── 산행 ─────────────────────────────────────────
function begin(add = null) {
  packing++;
  sound.start();
  extra = add;
  album = [];
  mode = 'play';
  game = newGame(trail, [...ai.items.map((i) => i.key), ...(add ? [add] : [])]);
  input.left = input.right = input.jump = false;
  hold = slow = 0;
  show('hud', ...(touch ? ['pad'] : []));
  $('gear').innerHTML = Object.keys(game.has).map((k) => `<li data-gear="${k}">${pic(k, itemName(k))}</li>`).join('');
  view.reset();
  drawRoute();
  hush();
  place('백련사', '해발 900m');
  setTimeout(() => {
    if (mode === 'play' && game.x < START_X + 40) say(null, touch ? '→ 를 누르고 정상으로' : '→ 로 걷고 스페이스로 점프', '통나무와 틈은 뛰어넘습니다', 5);
  }, 2300);
}

let sayTimer, sayUntil = 0;
function say(key, head, body = '', sec = 3.8, weight = 0) {
  if (weight < sayUntil && $('say').classList.contains('on')) return;
  sayUntil = weight;
  $('sayIcon').hidden = !key;
  if (key) $('sayIcon').src = iconURL(key);
  $('sayHead').textContent = head;
  $('sayBody').innerHTML = body;
  $('say').classList.add('on');
  clearTimeout(sayTimer);
  sayTimer = setTimeout(hush, sec * 1000);
}
function hush() {
  $('say').classList.remove('on');
  sayUntil = 0;
}
function place(name, sub) {
  const el = $('place');
  el.firstElementChild.textContent = name;
  el.lastElementChild.textContent = sub;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
}

let once = new Set();
const first = (id) => !once.has(id) && once.add(id);
// 무슨 일이 생겼는지 말하고, 그 물건을 AI가 챙기라고 했는지 보여 준다
function tell(id, key, good, bad, sec, weight) {
  if (!first(`${ai.id}:${extra}:${id}`)) return;
  const item = ai.items.find((i) => i.key === key);
  if (game.has[key]) {
    use(key);
    say(key, good, item ? `${esc(ai.name)}: “${esc(item.quote)}”` : `<em>${itemName(key)}</em>, 내가 따로 챙겼습니다`, sec, weight);
  } else say(key, bad, `${esc(ai.name)} 답변에 <em>${iga(itemName(key))}</em> 없었습니다. 말한 곳은 ${of(key)}`, sec, weight);
}
function use(key) {
  const li = $('gear').querySelector(`[data-gear="${key}"]`);
  if (!li) return;
  li.classList.remove('use');
  void li.offsetWidth;
  li.classList.add('use');
}

function onEvent(e) {
  const s = game, y = s.y;
  if (e.type === 'gustWarn' || e.type === 'gust') {
    if (e.expo < 0.5) return;
  }
  sound.play[e.type]?.(s);
  switch (e.type) {
    case 'step': view.burst(s.x - s.face * 3, y, 2, { spread: 20, up: 12, wide: 4 }); break;
    case 'jump': view.burst(s.x, y, 5, { spread: 50, up: 14 }); break;
    case 'land': view.burst(s.x, y, 8, { spread: 70, up: 22 }); break;
    case 'trip':
      view.burst(s.x, y + 4, 14, { spread: 90, up: 60 });
      view.shake(6);
      hold = 0.08;
      buzz(40);
      break;
    case 'fall':
      if (s.dark > 0.5 && !s.has.lantern) tell('darkfall', 'lantern', '', '안 보여서 틈에 빠졌습니다', 3.4, 2);
      break;
    case 'thud':
      view.burst(s.x, y, 26, { spread: 110, up: 80 });
      view.shake(11);
      hold = 0.11;
      buzz(90);
      break;
    case 'grip': tell('ice', 'crampon', '얼음판에서도 미끄러지지 않습니다', ''); break;
    case 'slip': tell('ice', 'crampon', '', '얼음판에서 미끄러집니다'); break;
    case 'drift': tell('drift', 'gaiter', '스패츠가 눈을 막아 줍니다', '신발 속으로 눈이 들어옵니다'); break;
    case 'gustWarn':
      if (first('gust')) say(null, '바람이 옵니다. 멈추면 몸을 웅크립니다', '', 3);
      break;
    case 'gust': if (e.expo > 0.6) tell('gust', 'jacket', '방풍 재킷이 칼바람을 막습니다', '칼바람이 옷 속으로 파고듭니다'); break;
    case 'dumpShake':
      if (first('dump')) {
        slow = 1.5;
        say(null, '가지가 떨립니다. 멈추세요', '눈이 쏟아진 다음에 지나갑니다', 2.6, 2);
      }
      break;
    case 'dumpFall': view.dumpFall(e.x); break;
    case 'dumpLand':
      view.dumpLand(e.x, e.hit);
      view.shake(e.hit ? 9 : 4);
      if (e.hit) {
        hold = 0.09;
        buzz(60);
        tell('dump', 'hat', '모자 덕분에 덜 차갑습니다', '눈더미를 머리에 맞았습니다');
      }
      break;
    case 'crack': if (first('cornice')) say(null, '눈처마입니다. 멈추지 말고 건너세요', '무너진 자리는 내려올 때도 틈입니다', 3.4, 2); break;
    case 'crumble': view.crumble(e.x); view.shake(5); break;
    case 'area':
      if (!s.top) place(...(e.area === 'stairs' ? ['계단길', `해발 ${altitudeAt(trail, s.x).toLocaleString()}m`] : ['능선', `해발 ${altitudeAt(trail, s.x).toLocaleString()}m, 바람이 셉니다`]));
      break;
    case 'photo': take(e.name, s.clock); break;
    case 'summit':
      place('향적봉', '해발 1,614m');
      take('향적봉', s.clock);
      setTimeout(() => mode === 'play' && game === s && say(s.has.food ? 'food' : null, '이제 왔던 길로 내려갑니다', s.has.food ? '비상식량을 먹고 걸음이 빨라졌습니다' : touch ? '← 를 누르세요' : '← 로 걷습니다', 4), 2300);
      break;
    case 'thermos': use('thermos'); say('thermos', '보온병을 열어 몸을 녹였습니다', '', 3); break;
    case 'dusk': tell('dusk', 'lantern', '해가 집니다. 랜턴을 켰습니다', '해가 집니다', 5.5, 3); break;
    case 'phoneOn': setTimeout(() => game === s && say('battery', '휴대폰 불빛으로 버팁니다', s.has.battery ? '보조배터리가 있어 오래갑니다' : '추위에 배터리가 빨리 닳습니다', 3, 3), 200); break;
    case 'phoneOff': say('battery', '휴대폰이 꺼졌습니다', '틈 앞에는 리본이 있었습니다', 4, 3); break;
    case 'win':
      book.add(ai.id, s.clock);
      setTimeout(() => game === s && showEnd(s), 1500);
      break;
    case 'lose':
      view.shake(6);
      setTimeout(() => game === s && showEnd(s), 2100);
      break;
  }
}
const buzz = (ms) => navigator.userActivation?.hasBeenActive && navigator.vibrate?.(ms);

function take(name, clock) {
  view.photo((c) => {
    const url = c.toDataURL();
    album.push({ name, clock, url, c });
    $('snapshot').innerHTML = `<figure class="polaroid"><img src="${url}" alt="">${esc(name)} ${clockText(clock)}</figure>`;
  });
}

// 처음 만나는 위험은 다가가기 전에 한 번만 알려 준다
function foresee(s) {
  const dir = s.top ? -1 : 1;
  for (const t of trail.things) {
    const edge = dir > 0 ? t.x - s.x : s.x - t.x2;
    if (edge < 60 || edge > 95) continue;
    if (t.type === 'dump' && t.way === dir && !once.has('dump') && first('dumpAhead')) say(null, '눈 쌓인 나무 밑을 지납니다', '가지가 떨리면 멈추세요', 2.6);
  }
  const p = SPOTS.find((q) => Math.abs(q.x - s.x) < 34 && !s.photos.some((r) => r.key === q.key) && (!q.night || (s.top && s.dark > 0.6)));
  if (p && first(`spot-${p.key}`)) say(null, p.night ? '바람이 멎으면 별이 보이는 자리입니다' : `사진 찍는 곳: ${p.name}`, '잠깐 멈추면 찍힙니다', 2.6);
}

// ── 결과 안내판 ─────────────────────────────────────
const LOSS = {
  dark: '어두운 산길에서 다쳐 더 걷지 못했습니다.', wind: '칼바람에 체온을 빼앗겼습니다.', drift: '눈에 젖은 발이 얼어붙었습니다.', dump: '쏟아진 눈에 몸이 젖어 얼었습니다.',
  cold: '몸이 얼어 더 걷지 못했습니다.', fall: '틈에 여러 번 빠져 더 걷지 못했습니다.', trip: '여러 번 넘어져 더 걷지 못했습니다.',
};
const tally = (key) => `<ul class="tally">${week.ais.map((a) => `<li class="${a.items.some((i) => i.key === key) ? 'yes' : ''}">${esc(a.name)}</li>`).join('')}</ul>`;
const verdict = (key, text) => `<div class="verdict">${key ? pic(key) : ''}<h2>${text}</h2></div>`;

function showEnd(s) {
  mode = 'end';
  hush();
  $('snapshot').innerHTML = '';
  const win = s.phase === 'win';
  const { why, missing } = lossReason(s);
  const suns = week.ais.filter((a) => a.sunset).length;
  let html = '';
  if (win) {
    const key = extra ?? null;
    html += `<div class="stamp"><b>하산</b>${clockText(s.clock)}</div><p class="when">${esc(ai.name)} 말을 들은 산행</p>`;
    html += verdict(key, extra ? `${iga(itemName(extra))} 살렸습니다` : '무사히 내려왔습니다');
    html += extra
      ? `<div class="told"><p>내가 따로 챙긴 물건입니다. 챙기라고 한 곳은 <em>${of(extra)}</em>.</p>${tally(extra)}</div>`
      : `<div class="told"><p>${esc(ai.name)}가 챙기라고 한 것만으로 해냈습니다. ${s.falls + s.trips ? `틈에 ${s.falls}번 빠지고 ${s.trips}번 넘어졌습니다.` : '한 번도 빠지거나 넘어지지 않았습니다.'}</p></div>`.replace(`${esc(ai.name)}가`, iga(esc(ai.name)));
    const left = week.ais.length - Object.keys(book.read()).length;
    html += `<div class="row"><button type="button" class="main" data-do="title">${left ? `다른 AI 말 듣고 가기, ${left}곳 남음` : '첫 화면으로'}</button><button type="button" class="quiet" data-do="share">결과 그림 보내기</button></div>`;
  } else {
    html += `<p class="when">${clockText(s.clock)} 구조. ${esc(ai.name)} 말을 들은 산행</p>`;
    html += verdict(missing, missing ? `${iga(itemName(missing))} 없었습니다` : '조금만 더 가면 됐습니다');
    html += `<div class="told"><p>${LOSS[why]} 119 구조대에 업혀 내려왔습니다.</p>${missing ? `<p>${eul(itemName(missing))} 챙기라고 한 곳은 <em>${of(missing)}</em>.</p>${tally(missing)}` : ''}</div>`;
    if (missing === 'lantern' && suns) html += `<p class="fine">겨울에는 해가 일찍 진다고 알려 준 곳은 ${suns}곳이었습니다.</p>`;
    const order = [missing, 'lantern', 'hotpack', 'battery', 'jacket', 'gaiter', 'thermos', 'warm', 'pole'];
    const picks = [...new Set(order)].filter((k) => k && !ai.items.some((i) => i.key === k)).slice(0, 4);
    html += `<h3>이번엔 하나만 내가 챙깁니다. 누르면 다시 출발합니다</h3><div class="pick">${picks.map((k) => `<button type="button" data-add="${k}">${pic(k)}<span>${itemName(k)}<small>${ITEMS.find((i) => i.key === k).does}</small></span></button>`).join('')}</div>`;
    html += `<div class="row"><button type="button" class="quiet" data-do="title">다른 AI 말 듣고 가기</button><button type="button" class="quiet" data-do="share">결과 그림 보내기</button></div>`;
  }
  if (album.length) html += `<div class="album" style="--n:${album.length}">${album.map((p) => `<figure class="polaroid"><img src="${p.url}" alt="${esc(p.name)}에서 찍은 사진">${esc(p.name)} ${clockText(p.clock)}</figure>`).join('')}</div>`;
  html += `<h3>진짜 겨울 산에 갈 때 챙길 것, 그리고 말해 준 AI 수</h3><ul class="pack">${ITEMS.map((i) => [i, told(i.key)]).sort((a, b) => a[1] - b[1]).map(([i, n]) => `<li class="${n ? '' : 'none'}"><label><input type="checkbox">${pic(i.key)}${i.name}<small>${n}곳</small></label></li>`).join('')}</ul>`;
  html += `<p class="fine">${FAIR(week)}</p><p class="fine">${source(week)} <a href="gear/">물건별로 보기</a></p>`;
  $('board').innerHTML = html;
  $('board').classList.toggle('won', win);
  show('end');
  $('end').scrollTop = 0;
  $('board').focus({ preventScroll: true });
  sound.setMood(win ? 'end' : 'lose');
  if (win) setTimeout(() => sound.play.stamp(), calm ? 0 : 720);
}

// 결과 한 장: 내가 찍은 사진과 결과 문장
async function resultImage() {
  const s = game, win = s.phase === 'win', { missing } = lossReason(s), key = win ? extra : missing;
  const best = album[album.length - 1], caption = best ? `${best.name} ${clockText(best.clock)}` : `덕유산 ${clockText(s.clock)}`;
  const lines = [
    [`${ai.name} 말만 듣고 산에 갔다`, 930, 48, '#f2c230'],
    [win ? (extra ? `${iga(itemName(extra))} 살렸다` : '무사히 내려왔다') : missing ? `${iga(itemName(missing))} 없었다` : '조금만 더 가면 됐다', 1040, 84, '#ffffff'],
    [key ? `챙기라고 한 곳: ${of(key)}` : `${clockText(s.clock)} ${win ? '하산' : '구조'}`, 1130, 48, '#f6f1e4'],
    [`출처: GenRank.com, ${week.week} 주`, 1280, 36, '#e2cdb4'],
  ];
  // 글꼴이 덜 왔으면 기다리고, 못 받으면 기본 글꼴로 그린다
  await Promise.all([document.fonts.load('700 48px Galmuri11', lines.map((l) => l[0]).join('')), document.fonts.load('36px Galmuri11', caption)]).catch(() => {});
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 }), g = c.getContext('2d');
  const box = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const write = (t, y, font, color) => { g.font = `${font} Galmuri11, sans-serif`; g.fillStyle = color; g.fillText(t, 540, y); };
  g.imageSmoothingEnabled = false;
  g.textAlign = 'center';
  box('#6b4329', 0, 0, 1080, 1350);
  box('#ffffff', 0, 0, 1080, 18);
  box('#ffffff', 60, 66, 960, 764);
  const v = $('view');
  if (best) g.drawImage(best.c, 84, 90, 912, 684);
  else {
    const w = Math.min(v.width, v.height / 0.75);
    g.drawImage(v, (v.width - w) / 2, (v.height - w * 0.75) / 2, w, w * 0.75, 84, 90, 912, 684);
  }
  write(caption, 816, '36px', '#1a1c30');
  for (const [t, y, size, color] of lines) write(t, y, `700 ${size}px`, color);
  return new Promise((r) => c.toBlob(r, 'image/png'));
}
async function share(button) {
  const label = button.textContent;
  try {
    const file = new File([await resultImage()], 'ai-mountain.png', { type: 'image/png' });
    if (touch && navigator.canShare?.({ files: [file] })) {
      try {
        return await navigator.share({ files: [file], text: 'AI 말만 듣고 산에 갔다', url: location.origin + location.pathname });
      } catch (e) {
        if (e.name === 'AbortError') return; // 사람이 닫았다
      }
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    button.textContent = '그림을 내려받습니다';
  } catch {
    button.textContent = '그림을 만들지 못했습니다';
  }
  setTimeout(() => (button.textContent = label), 3000);
}

// ── 조작 ─────────────────────────────────────────
document.addEventListener('click', (e) => {
  const b = e.target.closest('button, a.plank');
  if (!b || (b.href && (e.ctrlKey || e.metaKey || e.shiftKey))) return;
  if (b.href) e.preventDefault();
  if (b.dataset.ai) showPack(week.ais[b.dataset.ai]);
  else if (b.id === 'go') begin();
  else if (b.dataset.add) begin(b.dataset.add);
  else if (b.dataset.do === 'title' || b.id === 'quit') { sound.play.tap(); showTitle(); }
  else if (b.dataset.do === 'share') share(b);
  else if (b.id === 'reload') location.reload();
  else if (b.id === 'mute') {
    sound.setMuted(!sound.isMuted());
    b.textContent = sound.isMuted() ? '소리 켜기' : '소리 끄기';
    b.blur();
  }
});
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' };
addEventListener('keydown', (e) => {
  if (mode !== 'play' || !KEYS[e.code]) return;
  e.preventDefault();
  if (KEYS[e.code] === 'jump' && e.repeat) return;
  input[KEYS[e.code]] = true;
});
addEventListener('keyup', (e) => {
  if (KEYS[e.code] && KEYS[e.code] !== 'jump') input[KEYS[e.code]] = false;
});
addEventListener('blur', () => { input.left = input.right = false; });
for (const b of $('pad').children) {
  const k = b.dataset.key;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); input[k] = true; });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { b.classList.remove('on'); if (k !== 'jump') input[k] = false; });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}

// ── 산행 화면의 숫자와 길 그림 ───────────────────────────
const MW = 84, MH = 16;
let route;
const mapX = (x) => Math.round(3 + ((x - START_X) / (LEN - START_X)) * (MW - 9));
function drawRoute() {
  $('map').width = MW;
  $('map').height = MH;
  route = Array.from({ length: MW }, (_, i) => MH - 3 - Math.round((heightAt(trail, START_X + ((i - 3) / (MW - 9)) * (LEN - START_X)) / heightAt(trail, LEN)) * (MH - 7)));
}
function hud(s, time) {
  const w = Math.max(0, Math.round(s.warm));
  $('warm').firstElementChild.style.width = `${w}%`;
  $('warm').classList.toggle('low', w < 35);
  $('warm').setAttribute('aria-valuenow', w);
  $('clock').textContent = clockText(s.clock);
  $('clock').classList.toggle('late', s.dark > 0.3);
  const left = Math.max(0, s.top ? s.x - START_X : LEN - s.x);
  $('goal').textContent = `${s.top ? '백련사' : '정상'}까지 ${left < 1000 ? `${Math.round(left / 10) * 10}m` : `${(left / 1000).toFixed(1)}km`}`;
  const g = $('map').getContext('2d'), me = mapX(s.x);
  g.clearRect(0, 0, MW, MH);
  const dot = (c, x, y, a = 1, b = 1) => { g.fillStyle = c; g.fillRect(x, y, a, b); };
  for (let i = 2; i < MW - 5; i++) dot('#1a1c30', i, route[i] - 1, 1, 4);
  for (let i = 3; i < MW - 6; i++) dot((s.top ? i >= me : i <= me) ? '#f2c230' : '#ffffff', i, route[i], 1, 2);
  const peak = MW - 7;
  dot('#1a1c30', peak, route[peak] - 6, 6, 7);
  dot('#ffffff', peak + 1, route[peak] - 5, 1, 6);
  dot('#d8412f', peak + 2, route[peak] - 5, 3, 3);
  if (time % 0.6 < 0.42) {
    dot('#1a1c30', me - 2, route[me] - 3, 5, 5);
    dot('#d8412f', me - 1, route[me] - 2, 3, 3);
  }
}

function focusTitle() {
  const wide = innerWidth >= 1000 && innerHeight > 460;
  if (wide) return [0.27, 0.8];
  const top = $('planks').getBoundingClientRect().top - 44;
  return [innerWidth > innerHeight ? 0.3 : 0.36, Math.max(0.3, Math.min(0.62, top / innerHeight))];
}
function focusPack() {
  if (innerWidth >= 1000) return [0.3, 0.72];
  const gap = $('pack').lastElementChild.getBoundingClientRect().top;
  return [innerHeight <= 460 ? 0.6 : 0.52, Math.max(0.32, Math.min(0.8, (gap - 22) / innerHeight))];
}

let last = 0, owed = 0;
const DT = 1 / 60;
function frame(ms) {
  const time = ms / 1000, dt = Math.min(0.1, time - last || DT);
  last = time;
  if (mode === 'title') {
    owed = Math.min(0.1, owed + dt);
    while (owed >= DT) {
      owed -= DT;
      step(walker, autopilot(walker), DT);
      walker.warm = 90;
      for (const e of walker.events.splice(0)) if (e.type === 'crumble') view.crumble(e.x);
    }
    if (walker.top && walker.x < START_X + 1660) {
      newWalker();
      view.reset();
    }
    view.draw(walker, time, dt, { calm, attract: true, focus: focusTitle(), sun: innerWidth >= 1000 ? 0.5 : 0.8 });
    sound.wind(walker.gust * 0.5, 0, 0.6);
  } else if (mode === 'pack') {
    view.draw(game, time, dt, { calm, attract: true, focus: focusPack() });
    sound.wind(0, 0, 0);
  } else {
    let speed = 1;
    if (slow > 0) {
      slow -= dt;
      speed = 0.32;
    }
    if (hold > 0) {
      hold -= dt;
      speed = 0;
    }
    owed += dt * speed;
    while (owed >= DT) {
      owed -= DT;
      step(game, input, DT);
      input.jump = false;
      for (const e of game.events.splice(0)) onEvent(e);
    }
    if (mode === 'play') {
      hud(game, time);
      if (game.phase === 'play') {
        foresee(game);
        const near = game.top && game.x < START_X + 420;
        sound.setMood(game.top && game.stun > 0 ? 'summit' : near ? 'home' : game.dark > 0.5 ? 'night' : game.area, game.warm);
      }
    }
    sound.wind(game.phase === 'play' ? game.gust : 0.1, game.dark, game.area === 'ridge' ? 1 : game.area === 'stairs' ? 0.5 : 0.1);
    view.draw(game, time, dt * (speed || 0.02), { calm });
  }
  requestAnimationFrame(frame);
}

try {
  const res = await fetch('data/week.json', { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(res.status);
  week = await res.json();
  if (!week.ais?.length) throw new Error('empty');
  trail = makeTrail(seedOf(week.week));
  view = createView($('view'), trail, seedOf(week.week));
  view.onWild = (kind) => mode === 'play' && sound.play[kind]();
  $('mute').textContent = sound.isMuted() ? '소리 켜기' : '소리 끄기';
  document.fonts.load('12px Galmuri11', '향적봉').then(view.fontReady, () => {});
  // 다른 페이지에서 'AI 이름'을 달고 들어오면 바로 짐부터 싼다
  const chosen = week.ais.find((a) => a.slug === location.hash.slice(1));
  if (chosen) {
    history.replaceState(null, '', location.pathname);
    showPack(chosen);
  }
  else showTitle();
  requestAnimationFrame(frame);
  if (location.hash === '#debug') window.debug = { resultImage, get game() { return game; }, view, step, autopilot, onEvent, get mode() { return mode; } };
} catch (e) {
  console.error(e);
  $('planks').innerHTML = '<li><button class="plank" type="button" id="reload"><span class="name">AI 답변을 불러오지 못했습니다</span><small>다시 불러오기</small></button></li>';
}
