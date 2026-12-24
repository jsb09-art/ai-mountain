// 이번 주 측정값을 API에서 한 번 받아 저장한다. 방문자는 API를 부르지 않는다.
import { writeFile } from 'node:fs/promises';
import { extract } from './extract.mjs';

const slug = 'travel-mountains-best-general-2';
const key = process.env.GENRANK_API_KEY;
if (!key) {
  console.error('GENRANK_API_KEY 가 없습니다. 내 컴퓨터에서는 .env 파일에, GitHub에서는 저장소의 Secrets에 넣으세요.');
  process.exit(1);
}
const res = await fetch(`https://www.genrank.com/api/v2/questions/${slug}/results?language=ko`, {
  headers: { Authorization: `Bearer ${key}` },
  signal: AbortSignal.timeout(20000),
});
if (!res.ok) {
  const body = await res.json().catch(() => ({}));
  console.error(`API 오류 ${res.status} ${body.code ?? ''}: ${body.error ?? ''}`);
  process.exit(1);
}
const week = extract(await res.json(), slug);
if (week.ais.length < 2) {
  console.error('답변이 너무 적어 기존 파일을 그대로 둡니다.');
  process.exit(1);
}
await writeFile(new URL('../public/data/week.json', import.meta.url), JSON.stringify(week, null, 2) + '\n');
console.log(`${week.week} 측정, AI ${week.ais.length}곳, 오늘 남은 호출 ${res.headers.get('x-quota-remaining') ?? '?'}`);
for (const a of week.ais) console.log(`- ${a.name}: ${a.items.map((i) => i.key).join(', ')}`);
