import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extract } from '../scripts/extract.mjs';
import { makeTrail, newGame, step, seedOf, rng, lightRadius, lossReason, autopilot, altitudeAt, clockText, dumpAt, DUMP, SPOTS, LEN, START_X } from '../public/js/sim.js';
import { play, WEEKS } from './play.mjs';

const api = JSON.parse(await readFile(new URL('./answers.json', import.meta.url), 'utf8'));
const week = extract(api, 'x');
const bagOf = (id) => week.ais.find((a) => a.id === id).items.map((i) => i.key);
function flawless(items, w) {
  const s = newGame(makeTrail(seedOf(w)), items);
  while (s.phase === 'play' && s.t < 400) step(s, autopilot(s), 1 / 60);
  return s;
}

test('AI마다 다른 배낭이 나온다', () => {
  assert.equal(week.ais.length, 6);
  assert.deepEqual(bagOf('openai/gpt-6-luna'), ['crampon', 'warm']);
  assert.ok(bagOf('serpapi/naver-ai-mode').includes('thermos'));
  assert.ok(week.ais.every((a) => !a.items.some((i) => i.key === 'lantern')));
  assert.equal(week.ais.filter((a) => a.sunset).length, 2);
});

test('등산스틱은 찾고 플라스틱은 찾지 않는다', () => {
  const one = (t) => extract({ ...api, responses: [{ model_id: 'a', response_text: t }] }, {}).ais[0].items.map((i) => i.key);
  assert.deepEqual(one('등산스틱을 챙기세요'), ['pole']);
  assert.deepEqual(one('플라스틱 병'), []);
});

test('인용은 문장 중간에서 단어를 자르지 않는다', () => {
  const text = '### 준비물\n- **필수 장비**: 아이젠, 스패츠, 등산 스틱을 준비하고 여벌 양말과 여분의 옷도 배낭에 넣어 두면 갑작스러운 날씨 변화에 대처하기 좋습니다.[1]\n- 해가 일찍 지니 서두르세요.';
  const a = extract({ ...api, responses: [{ model_id: 'a', response_text: text }] }, {}).ais[0];
  const words = new Set(text.replace(/[*#\-[\]1]/g, ' ').split(/\s+/));
  for (const i of a.items) for (const w of i.quote.replace(/…/g, '').trim().split(' ')) assert.ok(words.has(w), `잘린 낱말: ${w}`);
  assert.equal(a.sunset, '해가 일찍 지니 서두르세요');
});

test('같은 주에는 산길이 같고 다른 주에는 다르다', () => {
  const [a, b, c] = ['2026-12-20', '2026-12-20', '2026-12-27'].map((w) => makeTrail(seedOf(w)));
  assert.deepEqual(a.things, b.things);
  assert.notDeepEqual(a.things, c.things);
});

test('어느 주의 산길에도 숲, 계단, 능선의 위험이 고루 있고 사진 자리는 비어 있다', () => {
  for (const w of WEEKS) {
    const trail = makeTrail(seedOf(w));
    for (const type of ['gap', 'rock', 'ice', 'drift', 'dump', 'cornice']) assert.ok(trail.things.some((t) => t.type === type), `${w} ${type}`);
    for (const p of SPOTS) assert.ok(trail.things.every((t) => t.x2 < p.x - 20 || t.x > p.x + 20), `${w} ${p.name}`);
    assert.equal(altitudeAt(trail, LEN), 1614);
    assert.equal(altitudeAt(trail, START_X), 900);
  }
});

test('실수 없이 가면 어떤 배낭으로도, 어느 주에도 내려올 수 있다', () => {
  for (const w of WEEKS)
    for (const a of week.ais) {
      const s = flawless(a.items.map((i) => i.key), w);
      assert.equal(s.phase, 'win', `${w} ${a.name}: 체온 ${s.warm.toFixed(0)}, x ${s.x.toFixed(0)}`);
      assert.equal(s.falls + s.trips + s.buried, 0, `${w} ${a.name}: 틈 ${s.falls} 바위 ${s.trips} 눈 ${s.buried}`);
      assert.ok(s.t < 130, `${w} ${a.name}: ${s.t}`);
    }
});

test('떨리는 나무 앞에서 멈추면 눈을 맞지 않고, 그냥 가면 맞는다', () => {
  const run = (stop) => {
    const s = newGame(makeTrail(seedOf('2026-12-20')), []);
    const tree = s.trail.things.find((t) => t.type === 'dump' && t.way === 1);
    s.x = tree.x - 70;
    for (let i = 0; i < 150; i++) step(s, { right: !(stop && dumpAt(s, tree) < DUMP.land), jump: false }, 1 / 60);
    return s.buried;
  };
  assert.equal(run(true), 0);
  assert.equal(run(false), 1);
});

test('눈처마는 멈추지 않으면 건너고, 머뭇거리면 무너진다', () => {
  const run = (wait) => {
    const s = newGame(makeTrail(seedOf('2026-12-20')), []);
    const c = s.trail.pits.find((t) => t.type === 'cornice');
    s.x = c.x - 6;
    for (let i = 0; i < 150; i++) step(s, { right: !(wait && s.x > c.x + 12), jump: false }, 1 / 60);
    assert.ok(s.fallen.has(c));
    return s.falls;
  };
  assert.equal(run(false), 0);
  assert.equal(run(true), 1);
});

test('바람이 불 때 멈추면 체온을 덜 잃는다', () => {
  const run = (dir) => {
    const s = newGame(makeTrail(seedOf('2026-12-20')), []);
    s.x = SPOTS[1].x;
    s.expo = 1.2;
    s.t = 6.3;
    for (let i = 0; i < 230; i++) step(s, dir ? { right: i % 40 < 20, left: i % 40 >= 20 } : {}, 1 / 60);
    return s.damage.wind;
  };
  assert.ok(run(false) < run(true) * 0.5);
});

test('사진 자리에 잠깐 서면 한 장만 찍힌다', () => {
  const s = newGame(makeTrail(seedOf('2026-12-20')), []);
  s.x = SPOTS[0].x;
  for (let i = 0; i < 200; i++) step(s, {}, 1 / 60);
  assert.deepEqual(s.photos.map((p) => p.key), ['icefall']);
});

test('밤을 넘겨도 시각은 24시를 넘지 않는다', () => {
  assert.equal(clockText(14 * 60 + 40), '14:40');
  assert.equal(clockText(31 * 60 + 8), '7:08');
});

test('진짜 API의 모델 이름을 짧게 바꾸고, 준비물을 몰아 말한 문장을 고른다', () => {
  const w = extract(
    {
      week_start: '2026-12-20',
      question: { text: '질문' },
      models: [{ model_id: 'openai/gpt-x', name: 'GPT-X' }, { model_id: 'new/ai', name: 'New AI' }],
      responses: [
        { model_id: 'new/ai', response_text: '아이젠, 장갑, 모자를 챙기세요.', entities: [] },
        { model_id: 'openai/gpt-x', response_text: '* **주의점:** 추우니 아이젠은 필수입니다.\n1. **필수:** 아이젠과 랜턴을 챙기세요.', entities: [{ name: '덕유산' }] },
      ],
    },
    'x',
  );
  assert.deepEqual(w.ais.map((a) => [a.name, a.model]), [['GPT', 'GPT-X'], ['New AI', 'New AI']]);
  assert.deepEqual(w.ais[0].lines, [{ text: '아이젠과 랜턴을 챙기세요', keys: ['crampon', 'lantern'] }]);
});

test('지금 올라가 있는 이번 주 데이터로 모든 AI의 산행을 끝까지 할 수 있다', async () => {
  const now = JSON.parse(await readFile(new URL('../public/data/week.json', import.meta.url), 'utf8'));
  assert.ok(now.ais.length >= 2);
  assert.equal(new Set(now.ais.map((a) => a.slug)).size, now.ais.length);
  for (const a of now.ais) assert.equal(flawless(a.items.map((i) => i.key), now.week).phase, 'win', a.name);
});
