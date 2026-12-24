// GenRank.com /questions/{slug}/results 응답 → 게임이 읽는 week.json
import { ITEMS } from '../public/js/items.js';

const ORDER = ITEMS.map((i) => i.key);
const SUNSET = /해가 (일찍|빨리|짧)|일몰/;

// 화면과 주소에 쓰는 짧은 이름. 정확한 모델 이름은 API가 준 그대로 model에 남긴다.
const SHORT = [
  [/^openai\//, 'GPT', 'gpt'], [/^anthropic\//, 'Claude', 'claude'], [/^google\/gemini/, 'Gemini', 'gemini'],
  [/google-ai-overview/, '구글 AI 개요', 'google-ai-overview'], [/naver-ai-mode/, '네이버 AI탭', 'naver-ai-tab'], [/naver-ai-overview/, '네이버 AI 브리핑', 'naver-ai-briefing'],
];
const itemsIn = (text) => ITEMS.filter((i) => i.find.test(text)).map((i) => i.key);
// '주의점: …' 같은 머리말은 뗀다. 머리말에만 있는 물건이 있으면 그대로 둔다.
function unlabel(text) {
  const rest = text.replace(/^[^:,.]{1,24}: +/, '');
  return itemsIn(rest).length === itemsIn(text).length ? rest : text;
}

// 마크다운 기호와 각주 번호를 걷어 내고 문장으로 나눈다
function sentences(text) {
  return text
    .split(/\n+/)
    .flatMap((line) => line.replace(/\*\*|__|`/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[\d+(, ?\d+)*\]/g, '').replace(/^\s*(#+|[-*•·]|\d+[.)])\s*/, '').split(/(?<=[.!?])\s+/))
    .map((t) => unlabel(t.replace(/\s+/g, ' ').trim().replace(/[.:]+$/, '')))
    .filter(Boolean);
}

// from~to를 반드시 담으면서 낱말 단위로 max자까지 줄인다
function trim(text, from, to, max) {
  if (text.length <= max) return text;
  let a = text.lastIndexOf(' ', from) + 1;
  let b = text.indexOf(' ', to);
  if (b < 0) b = text.length;
  for (;;) {
    const right = b < text.length ? (text.indexOf(' ', b + 1) + 1 || text.length + 1) - 1 : -1;
    if (right > 0 && right - a <= max) { b = right; continue; }
    const left = a > 0 ? text.lastIndexOf(' ', a - 2) + 1 : -1;
    if (left >= 0 && b - left <= max) { a = left; continue; }
    break;
  }
  return `${a > 0 ? '…' : ''}${text.slice(a, b).replace(/[,\s]+$/, '')}${b < text.length ? '…' : ''}`;
}

export function extract(api, slug) {
  const names = new Map((api.models ?? []).map((m) => [m.model_id, m.name]));
  const ais = (api.responses ?? [])
    .filter((r) => r.status !== 'failed' && r.response_text)
    .map((r) => {
      const list = sentences(r.response_text);
      const items = [], lines = [];
      // 준비물을 가장 많이 말한 문장부터 골라, 적은 수의 문장으로 배낭을 채운다
      const left = new Set(list.flatMap(itemsIn));
      while (left.size) {
        const cover = list.map((t) => itemsIn(t).filter((k) => left.has(k)));
        const at = cover.reduce((best, c, i) => (c.length > cover[best].length ? i : best), 0);
        const text = list[at];
        const hits = cover[at].map((key) => ({ key, m: ITEMS.find((i) => i.key === key).find.exec(text) })).sort((a, b) => a.m.index - b.m.index);
        for (const { key, m } of hits) {
          items.push({ key, quote: trim(text, m.index, m.index + m[0].length, 46) });
          left.delete(key);
        }
        const last = hits[hits.length - 1].m;
        lines.push({ at, text: trim(text, hits[0].m.index, last.index + last[0].length, 72), keys: hits.map((h) => h.key) });
      }
      const [, name, short] = SHORT.find(([re]) => re.test(r.model_id)) ?? [];
      const dusk = list.find((t) => SUNSET.test(t));
      const m = dusk && SUNSET.exec(dusk);
      return {
        id: r.model_id,
        slug: short ?? r.model_id.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name: name ?? names.get(r.model_id) ?? r.model_id,
        model: names.get(r.model_id) ?? r.model_id,
        first: r.entities?.[0]?.name ?? null,
        sunset: dusk ? trim(dusk, m.index, m.index + m[0].length, 46) : null,
        items: items.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key)),
        // 짐 싸는 화면에 보여 줄 문장
        lines: lines.sort((a, b) => a.at - b.at).map(({ text, keys }) => ({ text, keys })),
      };
    })
    // 적게 챙기라고 한 AI부터. 위에 있을수록 어려운 산행이다.
    .sort((a, b) => a.items.length - b.items.length);
  return {
    week: api.week_start,
    question: api.question.text,
    url: `https://www.genrank.com/ko-kr/q/${slug}`,
    ais,
  };
}
