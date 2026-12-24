# AI 말만 듣고 산에 갔다

AI가 챙기라고 한 준비물만 메고 겨울 덕유산에 오르는 웹 게임입니다. 배낭 속 물건은 “겨울 눈꽃 산행하기 좋은 산 어디야?”라는 질문에 AI 6곳이 실제로 한 답변에서 뽑습니다.

출처: GenRank.com

## 실행

Node.js 22 이상이 필요합니다. 설치할 패키지는 없습니다.

```
npm start      # http://localhost:5178
npm test       # 규칙과 난이도 시험
npm run refresh # 이번 주 답변을 API에서 받아 public/data/week.json 갱신
npm run build  # 올릴 폴더 dist 만들기
```

`public/data/week.json`에 마지막으로 받은 주의 데이터가 들어 있어 API 키 없이도 실행됩니다.

`npm run refresh`에는 API 키가 필요합니다. `.env.example`을 `.env`로 복사해 키를 넣으세요. 요청이 실패하면 기존 데이터를 그대로 둡니다. `.env`는 저장소에 올라가지 않고, 방문자의 브라우저에도 가지 않습니다.

## 쓰는 API

`GET /api/v2/questions/travel-mountains-best-general-2/results?language=ko`

- `responses[].response_text`: 준비물 이름을 찾아 배낭을 채웁니다 (`scripts/extract.mjs`).
- `models[].name`: 화면에는 짧은 이름(GPT, 네이버 AI탭 등)을 쓰고, 짐 싸는 화면에 정확한 모델 이름을 함께 적습니다.
- `responses[].entities[0]`: AI가 맨 먼저 말한 산.
- `week_start`: 산길 모양을 정합니다. 새 주가 측정되면 산길도 바뀝니다.

## 배포

`main`에 올리면 GitHub Actions(`.github/workflows/deploy.yml`)가 시험을 돌리고 GitHub Pages에 배포합니다. 월요일과 수요일 아침에는 API에서 새 측정값을 받아 시험을 통과하면 다시 배포합니다. 요청이나 시험이 실패하면 올라가 있던 사이트가 그대로 남습니다.

처음 한 번 저장소 설정이 필요합니다.

1. Settings > Pages > Source를 GitHub Actions로 바꿉니다.
2. Settings > Secrets and variables > Actions에 `GENRANK_API_KEY`를 추가합니다.

## 페이지

- `/`: 게임
- `/ai/gpt/`처럼 AI마다 한 쪽: 그 AI가 한 말, 배낭에 든 것, 말하지 않은 것
- `/gear/`: 준비물 14가지를 AI 몇 곳이 말했는지 보여 주는 표

글은 모두 첫 HTML에 들어 있습니다. 쪽마다 제목, 설명, 공유 그림이 따로 있습니다.

## 규칙

- 정상(향적봉)까지 2.5km를 올랐다가 해가 진 길을 되돌아옵니다. 배낭에 없는 물건은 쓸 수 없습니다.
- 눈 쌓인 가지가 떨리면 멈추고, 눈처마는 멈추지 않고 건너고, 바람이 불면 멈춰 웅크립니다.
- 조난하면 무엇이 없어서였는지, 그 물건을 챙기라고 한 AI가 몇 곳인지 보여 줍니다. 다음 산행에는 하나를 직접 챙길 수 있습니다.

## 구조

- `public/js/sim.js`: 게임 규칙. 화면과 무관해 Node에서 시험합니다.
- `public/js/render.js`, `sprites.js`: 도트 그림. 모두 코드로 그립니다. `public/img`의 공유 그림과 아이콘도 이 코드로 그려 저장한 것입니다.
- `public/js/sound.js`: 음악과 효과음 합성. 소리 파일이 없습니다.
- `public/js/main.js`: 첫 화면, 짐 싸기, 조작, 결과.
- `public/js/items.js`: 준비물 14가지와 답변에서 찾을 말.
- `public/js/words.js`: 게임과 읽는 페이지가 같이 쓰는 문장.
- `scripts/extract.mjs`: API 응답을 게임 데이터로 바꿉니다.
- `scripts/build.mjs`: 게임과 읽는 페이지를 `dist`에 만듭니다.

## 쓴 도구

Claude Code: 기획, 코드, 그림, 소리, 문구. 글꼴은 Galmuri(SIL OFL 1.1)입니다.
