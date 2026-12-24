// 화면과 미리 만드는 페이지(scripts/build.mjs)가 같이 쓰는 문장
import { ITEMS, itemName } from './items.js';

export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const hasFinal = (w) => (w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0;
export const iga = (w) => w + (hasFinal(w) ? '이' : '가');
export const eul = (w) => w + (hasFinal(w) ? '을' : '를');
export const eun = (w) => w + (hasFinal(w) ? '은' : '는');

export const told = (week, key) => week.ais.filter((a) => a.items.some((i) => i.key === key)).length;
export const FAIR = (week) => `“${esc(week.question)}”에 답하면서 그 물건까지 챙기라고 한 AI를 셌습니다. 산을 물은 질문이라, 준비물을 빠뜨렸다고 틀린 답은 아닙니다. 산에 가기 전에는 <a href="https://www.knps.or.kr" target="_blank" rel="noopener">국립공원공단</a> 안내를 확인하세요.`;

export function firsts(week) {
  const n = week.ais.length, same = week.ais.filter((a) => a.first?.includes('덕유산')).length;
  const q = `“${esc(week.question)}” AI ${n}곳`;
  return same ? `${q} ${same === n ? '모두' : `중 ${same}곳이`} <em>덕유산</em>부터 말했습니다.` : `${q}에 물었습니다.`;
}
// 나무 표지판. 자바스크립트 없이도 AI마다의 페이지로 갈 수 있게 링크로 둔다.
export function planks(week, icon, done = {}, clock = String) {
  return week.ais
    .map((a, i) => {
      const names = a.items.map((x) => itemName(x.key)).join(', ') || '챙기라는 말 없음';
      const mark = done[a.id] === undefined ? '' : `<span class="done">하산 ${clock(done[a.id])}</span>`;
      const things = a.items.map((x) => `<img src="${icon(x.key)}" alt="${itemName(x.key)}" width="24" height="24">`).join('') || '<small>챙기라는 말 없음</small>';
      return `<li><a class="plank" href="ai/${a.slug}/" data-ai="${i}" aria-label="${esc(a.name)}: ${names}"><span class="name">${esc(a.name)}</span>${mark}<span class="things">${things}</span></a></li>`;
    })
    .join('');
}
export const source = (week) => `출처: GenRank.com, ${week.week} 주 측정. <a href="${week.url}" target="_blank" rel="noopener">AI 답변 원문</a>`;

// AI가 한 말에서 물건 이름만 칠한다
export function marked(line) {
  const cuts = line.keys
    .map((key) => ({ key, m: ITEMS.find((i) => i.key === key).find.exec(line.text) }))
    .filter((c) => c.m)
    .sort((a, b) => a.m.index - b.m.index);
  let html = '', at = 0;
  for (const { key, m } of cuts) {
    if (m.index < at) continue;
    html += `${esc(line.text.slice(at, m.index))}<mark data-key="${key}">${esc(m[0])}</mark>`;
    at = m.index + m[0].length;
  }
  return html + esc(line.text.slice(at));
}
