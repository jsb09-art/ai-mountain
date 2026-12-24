import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { readFile } from 'node:fs/promises';
import { extract } from '../scripts/extract.mjs';
import { lossReason } from '../public/js/sim.js';
import { play, WEEKS } from './play.mjs';

const api = JSON.parse(await readFile(new URL('./answers.json', import.meta.url), 'utf8'));
const week = extract(api, 'x');
const bagOf = (id) => week.ais.find((a) => a.id === id).items.map((i) => i.key);
const rate = (items) =>
  new Promise((ok, no) => new Worker(new URL('./play.mjs', import.meta.url), { workerData: { items } }).once('message', ok).once('error', no));

test('랜턴을 챙기면 살아 내려올 확률이 크게 오른다', async () => {
  // AI마다 산행 240번. 따로 돌 수 있으니 스레드에 나눠 맡긴다
  const jobs = week.ais.flatMap((a) => [a.items.map((i) => i.key), [...a.items.map((i) => i.key), 'lantern']]);
  const rates = [], total = jobs.length;
  await Promise.all(
    Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
      while (jobs.length) {
        const n = total - jobs.length;
        rates[n] = await rate(jobs.shift());
      }
    }),
  );
  const rows = week.ais.map((a, i) => ({ ai: a.name, 그대로: rates[i * 2], 랜턴추가: rates[i * 2 + 1] }));
  console.table(rows);
  for (const r of rows) assert.ok(r.랜턴추가 >= r.그대로 + 0.08, `${r.ai}: ${r.그대로} → ${r.랜턴추가}`);
  assert.ok(rows.reduce((n, r) => n + r.랜턴추가 - r.그대로, 0) / rows.length > 0.3);
});

test('조난 이유는 대부분 랜턴으로 나온다', () => {
  let dark = 0, lose = 0;
  for (let i = 0; i < 200; i++) {
    const s = play(bagOf('openai/gpt-6-luna'), { miss: 0.1, seed: i + 1, week: WEEKS[i % WEEKS.length] });
    if (s.phase !== 'lose') continue;
    lose++;
    if (lossReason(s).missing === 'lantern') dark++;
  }
  console.log(`조난 ${lose}번 중 랜턴 때문 ${dark}번`);
  assert.ok(dark > lose / 2);
});
