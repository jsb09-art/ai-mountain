// 배낭에 들어갈 수 있는 물건과, AI 답변에서 그 물건을 찾는 말.
export const ITEMS = [
  { key: 'crampon', name: '아이젠', find: /아이젠/, does: '빙판에서 미끄러지지 않는다' },
  { key: 'gaiter', name: '스패츠', find: /스패츠/, does: '깊은 눈에서 덜 느려진다' },
  { key: 'pole', name: '등산 스틱', find: /(?<!플라)스틱/, does: '오르막이 빨라진다' },
  { key: 'boots', name: '등산화', find: /등산화(?! ?안)/, does: '걸음이 조금 빨라진다' },
  { key: 'warm', name: '방한복', find: /방한복|방한 ?장비|방한용품|방한 및|방한·|겹겹이|보온 의류/, does: '체온이 천천히 떨어진다' },
  { key: 'jacket', name: '방풍 재킷', find: /방풍/, does: '칼바람을 막는다' },
  { key: 'gloves', name: '장갑', find: /장갑/, does: '체온이 천천히 떨어진다' },
  { key: 'hat', name: '모자', find: /모자/, does: '체온이 천천히 떨어진다' },
  { key: 'neck', name: '넥워머', find: /넥워머|목도리/, does: '체온이 천천히 떨어진다' },
  { key: 'thermos', name: '보온병', find: /보온병/, does: '추울 때 한 번 몸을 녹인다' },
  { key: 'food', name: '비상식량', find: /비상식량|행동식|간식/, does: '정상에서 먹고 걸음이 빨라진다' },
  { key: 'lantern', name: '랜턴', find: /랜턴|헤드램프|손전등/, does: '밤길이 보인다' },
  { key: 'hotpack', name: '핫팩', find: /핫팩|손난로/, does: '체온이 훨씬 천천히 떨어진다' },
  { key: 'battery', name: '보조배터리', find: /보조 ?배터리/, does: '휴대폰 불빛이 오래간다' },
];
export const itemName = (key) => ITEMS.find((i) => i.key === key)?.name ?? key;
