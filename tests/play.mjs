// 테스트에서 같이 쓰는 '사람 흉내' 산행. 일꾼 스레드로 부르면 살아 내려온 비율을 돌려준다.
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { makeTrail, newGame, step, seedOf, rng, lightRadius, dumpAt, DUMP } from '../public/js/sim.js';

export const WEEKS = ['2026-12-20', '2026-12-27', '2027-01-03', '2027-01-10', '2027-01-17', '2027-01-24'];

// 사람 흉내: 불빛 안에 들어온 것만 보고 뛰고, 낮에도 가끔 놓친다.
export function play(items, { miss = 0, seed = 1, week: w = '2026-12-20' } = {}) {
  const trail = makeTrail(seedOf(w));
  const s = newGame(trail, items);
  const rnd = rng(seed);
  const plan = new Map();
  const seen = () => s.dark < 0.5 || lightRadius(s) > 50;
  const decide = (id) => {
    if (!plan.has(id)) plan.set(id, rnd() < (seen() ? miss : Math.max(miss, 0.45)) ? -1 : 3 + rnd() * 6);
    return plan.get(id);
  };
  for (let i = 0; i < 60 * 400 && s.phase === 'play'; i++) {
    const dir = s.top ? -1 : 1;
    let jump = false, wait = false;
    for (const t of trail.things) {
      const edge = dir > 0 ? t.x - s.x : s.x - t.x2;
      if (edge < 0 || edge > 60) continue;
      if (t.type === 'gap' || t.type === 'rock' || s.fallen.has(t)) {
        if (edge < 40 && decide(`${dir}${t.x}`) >= edge) jump = true;
      } else if (t.type === 'dump') {
        const at = dumpAt(s, t);
        if (at !== undefined && at < DUMP.land && edge > 12 && edge < 40 && decide(`d${t.x}`) > 0) wait = true;
      }
    }
    if (s.gust > 0.75 && s.ground && rnd() < 0.6) wait = true;
    step(s, { right: dir > 0 && !wait, left: dir < 0 && !wait, jump }, 1 / 60);
    s.events.length = 0;
  }
  return s;
}

if (!isMainThread && workerData?.items) {
  let win = 0;
  for (let i = 0; i < 120; i++) if (play(workerData.items, { miss: 0.1, seed: i + 1, week: WEEKS[i % WEEKS.length] }).phase === 'win') win++;
  parentPort.postMessage(win / 120);
}
