// public과 이번 주 데이터로 올릴 폴더 dist를 만든다. 글자는 첫 HTML에 다 들어가게 미리 써 둔다.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEMS, itemName } from '../public/js/items.js';
import { esc, eul, eun, FAIR, firsts, marked, planks, source, told } from '../public/js/words.js';

const from = new URL('../public/', import.meta.url), to = new URL('../dist/', import.meta.url);
const GAME = 'AI 말만 듣고 산에 갔다';
const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const names = (keys) => keys.map(itemName).join(', ');

// site: 배포 주소. 없으면 검색용 절대 주소만 빠진다.
export async function build(site = '') {
  if (site && !site.endsWith('/')) site += '/';
  const week = JSON.parse(await readFile(new URL('data/week.json', from), 'utf8'));
  const n = week.ais.length;
  const none = ITEMS.filter((i) => !told(week, i.key)).map((i) => i.key), all = ITEMS.filter((i) => told(week, i.key) === n).map((i) => i.key);
  const icon = (root) => (key) => `${root}img/${key}.png`;
  const pic = (key) => `<img src="${icon('../')(key)}" alt="" width="24" height="24">`;

  const head = ({ path, title, about, image, type = 'website' }) =>
    [
      `<title>${esc(title)}</title>`,
      `<meta name="description" content="${esc(about)}">`,
      `<meta property="og:type" content="${type}">`,
      `<meta property="og:site_name" content="${GAME}">`,
      `<meta property="og:locale" content="ko_KR">`,
      `<meta property="og:title" content="${esc(title)}">`,
      `<meta property="og:description" content="${esc(about)}">`,
      ...(site ? [`<link rel="canonical" href="${site}${path}">`, `<meta property="og:url" content="${site}${path}">`, `<meta property="og:image" content="${site}img/${image}.png">`] : []),
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      '<meta name="twitter:card" content="summary_large_image">',
    ].join('\n');
  const save = async (path, html) => {
    const file = new URL(path, to);
    await mkdir(dirname(fileURLToPath(file)), { recursive: true });
    await writeFile(file, html);
  };

  await cp(from, to, { recursive: true });

  // 게임
  const game = {
    path: '', title: `${GAME}: AI가 싸 준 배낭으로 겨울 덕유산 오르기`, image: 'og', type: 'website',
    about: `${plain(firsts(week))} AI가 챙기라고 한 것만 메고 정상에 올랐다가 해 지는 산을 내려오는 무료 웹 게임.`,
  };
  const ld = { '@context': 'https://schema.org', '@type': 'VideoGame', name: GAME, description: game.about, inLanguage: 'ko', genre: '산행', gamePlatform: '웹 브라우저', ...(site && { url: site, image: `${site}img/og.png` }), offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' } };
  const shell = await readFile(new URL('index.html', from), 'utf8');
  const fill = { head: `${head(game)}\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`, firsts: firsts(week), planks: planks(week, icon('')), source: source(week) };
  await save('index.html', shell.replace(/<!--(head|firsts|planks|source)-->/g, (_, k) => fill[k]));

  // 읽는 페이지. 게임과 같은 글꼴, 같은 나무판을 쓴다.
  const top = shell.slice(shell.indexOf('<meta name="theme-color"'), shell.indexOf('</head>'));
  const page = (root, meta, body) =>
    `<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n${head(meta)}\n${top.replace('href="style.css"', `href="${root}style.css"`)}</head>\n<body class="read">\n<main class="board">\n${body}\n<p class="fine">${FAIR(week)}</p>\n<p class="fine">${source(week)}</p>\n</main>\n</body>\n</html>\n`;
  const others = (root, self) => `<ul class="links">${week.ais.filter((a) => a !== self).map((a) => `<li><a href="${root}ai/${a.slug}/">${esc(a.name)} 말만 들으면</a></li>`).join('')}${self ? `<li><a href="${root}gear/">물건별로 보기</a></li>` : ''}<li><a href="${root}">게임 첫 화면</a></li></ul>`;

  for (const a of week.ais) {
    const has = a.items.map((i) => i.key), miss = ITEMS.map((i) => i.key).filter((k) => !has.includes(k));
    const drawn = SHARED.includes(a.slug) ? `og-${a.slug}` : 'og';
    const meta = {
      path: `ai/${a.slug}/`, image: drawn, title: `${a.name} 말만 듣고 겨울 산에 가면 준비물은 ${has.length}가지 | ${GAME}`,
      about: `“${week.question}” ${eun(a.name)} ${a.first ? `${eul(a.first)} 먼저 말하고 ` : ''}${has.length ? `${eul(names(has))} 챙기라고 했습니다.` : '챙길 물건은 말하지 않았습니다.'}${has.includes('lantern') ? '' : ' 랜턴은 말하지 않았습니다.'} ${week.week} 주 측정.`,
    };
    const body = `<p class="when">${esc(a.model)}, ${week.week} 주 측정</p>
<h1>${esc(a.name)} 말만 듣고 산에 가면</h1>
<div class="chat"><p class="ask">${esc(week.question)}</p>${a.lines.map((l) => `<p class="line">${marked(l)}</p>`).join('')}</div>
<p>${a.first ? `${eun(esc(a.name))} <em>${esc(a.first)}</em>부터 말했습니다. ` : ''}${a.sunset ? `겨울에는 해가 일찍 진다고도 알려 줬습니다. “${esc(a.sunset)}”` : '겨울에 해가 일찍 진다는 말은 없었습니다.'}</p>
<h2>배낭에 든 것 ${has.length}가지</h2>
<ul class="gear">${has.map((k) => `<li>${pic(k).replaceAll('../', '../../')}${itemName(k)}</li>`).join('') || '<li>없음</li>'}</ul>
<a class="main" href="../../#${a.slug}">이 배낭으로 산에 가기</a>
<h2>말하지 않은 것 ${miss.length}가지</h2>
<ul class="gear">${miss.map((k) => `<li>${pic(k).replaceAll('../', '../../')}${itemName(k)}<small>${told(week, k) ? `${told(week, k)}곳이 말함` : '아무도 말 안 함'}</small></li>`).join('')}</ul>
${others('../../', a)}`;
    await save(`ai/${a.slug}/index.html`, page('../../', meta, body));
  }

  const found = [all.length ? `${eun(names(all))} ${n}곳 모두 챙기라고 했습니다.` : '', none.length ? `${eun(names(none))} 한 곳도 말하지 않았습니다.` : ''].filter(Boolean).join(' ');
  const rows = ITEMS.map((i) => ({ ...i, n: told(week, i.key) })).sort((a, b) => b.n - a.n);
  await save(
    'gear/index.html',
    page(
      '../',
      { path: 'gear/', image: 'og-gear', title: `겨울 산행 준비물, AI ${n}곳은 무엇을 챙기라고 했나 | ${GAME}`, about: `“${week.question}”라는 질문에 AI ${n}곳이 답하며 챙기라고 한 준비물 표. ${found} ${week.week} 주 측정.` },
      `<p class="when">${week.week} 주 측정</p>
<h1>겨울 산 준비물, <br>AI는 뭐라고 했나</h1>
<p>${found}</p>
<table><thead><tr><th scope="col">준비물</th>${week.ais.map((a) => `<th scope="col"><a href="../ai/${a.slug}/">${esc(a.name)}</a></th>`).join('')}<th scope="col">합계</th></tr></thead>
<tbody>${rows.map((r) => `<tr${r.n ? '' : ' class="none"'}><th scope="row">${pic(r.key)}${r.name}</th>${week.ais.map((a) => (a.items.some((i) => i.key === r.key) ? '<td class="yes">○</td>' : '<td><span class="hide">없음</span></td>')).join('')}<td>${r.n}</td></tr>`).join('')}</tbody></table>
<a class="main" href="../">AI가 싸 준 배낭으로 산에 가기</a>`,
    ),
  );

  await save(
    '404.html',
    `<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>길을 잘못 들었습니다 | ${GAME}</title>\n<meta name="robots" content="noindex">\n${top.replace('href="style.css"', `href="${site}style.css"`)}</head>\n<body class="read">\n<main class="board"><h1>길을 잘못 <br>들었습니다</h1><p>없는 주소입니다.</p><a class="main" href="${site || '/'}">게임 첫 화면으로</a></main>\n</body>\n</html>\n`,
  );
  const paths = ['', 'gear/', ...week.ais.map((a) => `ai/${a.slug}/`)];
  if (site) await save('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `<url><loc>${site}${p}</loc><lastmod>${week.week}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  return paths;
}
// 이름을 넣어 미리 그려 둔 공유 그림 (public/img/og-*.png)
const SHARED = ['gpt', 'claude', 'gemini', 'google-ai-overview', 'naver-ai-tab', 'naver-ai-briefing'];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await rm(to, { recursive: true, force: true });
  const paths = await build(process.env.SITE_URL);
  console.log(`dist에 ${paths.length}쪽을 만들었습니다: ${paths.map((p) => '/' + p).join(' ')}`);
}
