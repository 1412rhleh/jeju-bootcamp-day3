/* 모다들엉 주문 앱: 화면과 상관없는 계산만 모아 둔 파일 (test.html 에서도 씀)
   값은 1일차 기획/모다들엉_홈페이지_시안.html 과 같다. 시안 값이라 실제 판매 전에 다시 정한다. */
(function () {
  const LINES = {
    spring: { name: '봄', line: '한라', word: '걸으멍', bg: '#eef0e2', soft: '#dfe5c8', ink: '#23331f', acc: '#4f7326', shirt: '#fbfaf3',
      intro: '한라산과 오름, 억새를 그렸어요.', motif: '한라산 · 오름 · 억새', detail: '소매·밑단에 오름 곡선 무늬' },
    summer: { name: '여름', line: '바당', word: '놀멍', bg: '#e3eef2', soft: '#cfe1e8', ink: '#0f2f45', acc: '#1f5f8b', shirt: '#fbfbf8',
      intro: '해 뜨는 성산과 물질하는 해녀를 그렸어요.', motif: '성산일출봉 · 해녀 · 파도', detail: '소매·밑단에 파도 무늬' },
    autumn: { name: '가을', line: '돌', word: '쉬멍', bg: '#ece6dc', soft: '#ddd4c6', ink: '#2b2724', acc: '#7a5a2f', shirt: '#f1ece3',
      intro: '돌담 앞에 선 돌하르방을 그렸어요.', motif: '돌하르방 · 돌담', detail: '소매·밑단에 현무암 돌담 무늬' },
    winter: { name: '겨울', line: '동백', word: '혼저옵서예', bg: '#f3ece8', soft: '#e8dbd5', ink: '#2a1715', acc: '#a3222a', shirt: '#fbf7f3',
      intro: '가지 위로 활짝 핀 동백을 그렸어요.', motif: '동백꽃 · 꽃잎', detail: '소매·밑단에 꽃잎 무늬' }
  };
  const LINE_ORDER = ['spring', 'summer', 'autumn', 'winter'];

  /* 디자인(그림) 14개: 라인마다 기본 그림 1개 + 새 그림 2~3개. id가 라인 이름과 같은 것이 기본 그림이다.
     상품 번호는 '디자인id-옷id' (예: spring-tee, canola-hood). 디자인 id에는 하이픈을 쓰지 않는다. */
  const DESIGN_LIST = [
    { id: 'spring', img: 'images/spring-modadreong.jpg', line: 'spring', name: '한라산', motif: '한라산 · 오름 · 억새', intro: '한라산과 오름, 억새를 그렸어요.' },
    { id: 'canola', img: 'images/canola-modadreong.jpg', line: 'spring', name: '유채꽃밭', motif: '유채꽃 · 노란 꽃밭', intro: '바람에 흔들리는 노란 유채꽃밭을 그렸어요.' },
    { id: 'pony', img: 'images/pony-modadreong.jpg', line: 'spring', name: '조랑말', motif: '제주 조랑말 · 초원', intro: '초원에서 풀을 뜯는 제주 조랑말을 그렸어요.' },
    { id: 'pig', img: 'images/pig-modadreong.jpg', line: 'spring', name: '흑돼지', motif: '제주 흑돼지 · 풀밭', intro: '풀밭에서 쉬는 통통한 제주 흑돼지를 귀엽게 그렸어요.' },
    { id: 'summer', img: 'images/summer-modadreong.jpg', line: 'summer', name: '성산일출봉', motif: '성산일출봉 · 해녀 · 파도', intro: '해 뜨는 성산과 물질하는 해녀를 그렸어요.' },
    { id: 'haenyeo', img: 'images/haenyeo-modadreong.jpg', line: 'summer', name: '해녀 물질', motif: '해녀 · 테왁 · 망사리', intro: '바다 위 테왁과 물질하는 해녀를 그렸어요.' },
    { id: 'dolphin', img: 'images/dolphin-modadreong.jpg', line: 'summer', name: '남방큰돌고래', motif: '남방큰돌고래 · 파도', intro: '제주 바다를 뛰어오르는 남방큰돌고래를 그렸어요.' },
    { id: 'biyang', img: 'images/biyang-modadreong.jpg', line: 'summer', name: '협재 비양도', motif: '비양도 · 협재 바다', intro: '협재 바다 너머로 보이는 비양도를 그렸어요.' },
    { id: 'autumn', line: 'autumn', name: '돌하르방', motif: '돌하르방 · 돌담', intro: '돌담 앞에 선 돌하르방을 그렸어요.' },
    { id: 'chogajip', line: 'autumn', name: '초가집', motif: '초가집 · 정낭 · 돌담', intro: '돌담 마당에 정낭이 걸린 초가집을 그렸어요.' },
    { id: 'gamgyul', line: 'autumn', name: '감귤', motif: '감귤 · 귤나무 가지', intro: '가지마다 주렁주렁 열린 제주 감귤을 그렸어요.' },
    { id: 'winter', line: 'winter', name: '동백꽃', motif: '동백꽃 · 꽃잎', intro: '가지 위로 활짝 핀 동백을 그렸어요.' },
    { id: 'noru', line: 'winter', name: '눈 덮인 한라산', motif: '눈 덮인 한라산 · 노루', intro: '눈 덮인 한라산 아래 서 있는 노루를 그렸어요.' },
    { id: 'jusang', line: 'winter', name: '대포 주상절리대', motif: '대포 주상절리대 · 눈 · 파도', intro: '제주 해안의 육각 기둥 절벽 위에 눈이 쌓이고, 앞에서 파도가 치는 모습을 그렸어요.' }
  ].map(d => ({ ...d, art: 'art-' + d.id, main: d.id === d.line }));
  const DESIGNS = {}; DESIGN_LIST.forEach(d => DESIGNS[d.id] = d);
  const designsOf = line => DESIGN_LIST.filter(d => d.line === line);
  /* 옷 이름 앞에 붙는 말: 기본 그림은 라인 이름만 (한라), 새 그림은 라인 + 그림 이름 (한라 유채꽃밭) */
  const designLabel = id => { const d = DESIGNS[id]; return d ? (d.main ? LINES[d.line].line : LINES[d.line].line + ' ' + d.name) : ''; };

  const ITEMS = [
    { id: 'tee', name: '반팔 티셔츠', price: 39000, fabric: '면 100%', place: '등에 큰 그림', view: '뒷모습' },
    { id: 'mtm', name: '맨투맨', price: 59000, fabric: '면 100%', place: '가슴에 작은 그림', view: '앞모습' },
    { id: 'hood', name: '후디', price: 69000, fabric: '면 80%, 폴리 20% 기모', place: '등에 그림', view: '뒷모습' }
  ];
  const SIZES = ['S', 'M', 'L', 'XL'];
  const SIZE_TABLE = {
    tee: { chest: [50, 53, 56, 59], length: [68, 71, 74, 77] },
    mtm: { chest: [56, 59, 62, 65], length: [66, 69, 72, 75] },
    hood: { chest: [58, 61, 64, 67], length: [68, 71, 74, 77] }
  };
  const SHIP_FEE = 3000, FREE_SHIP = 50000;
  const PAY = { card: '신용·체크카드', transfer: '계좌이체', bank: '무통장 입금', easy: '간편결제' };

  const won = n => Number(n).toLocaleString('ko-KR') + '원';
  const item = id => ITEMS.find(i => i.id === id);
  const productId = (designId, itemId) => designId + '-' + itemId;
  const parseProduct = pid => { const [design, itemId] = String(pid).split('-'), d = DESIGNS[design]; return d && item(itemId) ? { design, line: d.line, itemId } : null; };

  /* 달로 계절 라인 고르기: 3~5 봄, 6~8 여름, 9~11 가을, 12~2 겨울 */
  const lineOfMonth = m => (m >= 3 && m <= 5) ? 'spring' : (m >= 6 && m <= 8) ? 'summer' : (m >= 9 && m <= 11) ? 'autumn' : 'winter';

  /* 장바구니 합계: 상품 합계, 배송비(5만 원 이상 무료), 무료까지 남은 돈 */
  function totals(cart) {
    const goods = cart.reduce((s, c) => { const it = item(parseProduct(c.pid)?.itemId); return s + (it ? it.price * c.qty : 0); }, 0);
    const count = cart.reduce((s, c) => s + c.qty, 0);
    const ship = goods === 0 || goods >= FREE_SHIP ? 0 : SHIP_FEE;
    return { goods, ship, total: goods + ship, count, toFree: goods > 0 && goods < FREE_SHIP ? FREE_SHIP - goods : 0 };
  }

  /* 같은 옷, 같은 사이즈면 수량만 더한다. 한 줄 최대 9장 */
  function addToCart(cart, pid, size, qty) {
    const next = cart.map(c => ({ ...c }));
    const hit = next.find(c => c.pid === pid && c.size === size);
    if (hit) hit.qty = Math.min(9, hit.qty + qty); else next.push({ pid, size, qty: Math.min(9, qty) });
    return next;
  }

  /* 평소 잘 맞는 옷의 가슴 단면(cm)으로 사이즈 추천. 애매하면 한 치수 크게 */
  function recommendSize(itemId, chestCm) {
    const t = SIZE_TABLE[itemId], v = Number(chestCm);
    if (!t || !isFinite(v) || v <= 0) return null;
    const i = t.chest.findIndex(c => c >= v);
    if (i === -1) return { size: 'XL', note: 'XL 가슴 단면(' + t.chest[3] + 'cm)보다 커요. XL도 작을 수 있어요.' };
    if (i === 0 && v < t.chest[0] - 3) return { size: 'S', note: 'S도 넉넉할 수 있어요.' };
    return { size: SIZES[i], note: v === t.chest[i] ? '단면이 딱 맞아요.' : '애매해서 한 치수 크게 골랐어요.' };
  }

  /* 주문서 확인: 비어 있거나 틀린 칸의 이름과 이유를 돌려준다 */
  function checkOrder(f) {
    const err = {};
    if (!String(f.name || '').trim()) err.name = '받는 분 이름을 적어 주세요.';
    if (!/^01[016789]-?\d{3,4}-?\d{4}$/.test(String(f.phone || '').trim())) err.phone = '휴대폰 번호를 010-1234-5678 처럼 적어 주세요.';
    if (String(f.addr || '').trim().length < 5) err.addr = '받을 주소를 적어 주세요.';
    if (!PAY[f.pay]) err.pay = '결제 방법을 골라 주세요.';
    if (!f.agree) err.agree = '주문 내용 확인에 동의해 주세요.';
    return err;
  }

  /* 주문 번호: MD-260416-7KQ3 (주문한 날 + 겹치지 않는 4글자) */
  function orderNo(date, code) {
    const p = n => String(n).padStart(2, '0');
    return 'MD-' + p(date.getFullYear() % 100) + p(date.getMonth() + 1) + p(date.getDate()) + '-' + String(code).padStart(4, '0');
  }

  /* 주문 번호 뒤 4자리: 여러 핸드폰에서 같은 날 주문해도 겹치지 않게 무작위 글자 (헷갈리는 0 O 1 I 뺌) */
  function orderCode(rand) {
    const ab = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', r = rand || Math.random;
    let s = ''; for (let i = 0; i < 4; i++) s += ab[Math.floor(r() * ab.length)];
    return s;
  }

  /* ── 판매자 시트 ── */
  const STATUS = ['접수', '상품 준비', '발송', '배송 완료', '취소'];
  const statusOf = (o, map) => o.cancel ? '취소' : (map && map[o.no]) || '접수';
  const itemText = c => { const p = parseProduct(c.pid), it = p && item(p.itemId); return it ? designLabel(p.design) + ' ' + it.name + ' ' + c.size + ' × ' + c.qty : '알 수 없는 상품'; };

  const ORDER_HEAD = ['주문 번호', '주문 시각', '상태', '받는 분', '휴대폰', '주소', '배송 요청', '주문 상품', '수량', '상품 금액', '배송비', '합계', '결제 방법'];
  /* 주문 하나 = 한 줄 (최근 주문이 위) */
  function orderRows(orders, map) {
    return [...orders].sort((a, b) => (b.ts || 0) - (a.ts || 0)).map(o => {
      const t = totals(o.items || []);
      return [o.no, o.at, statusOf(o, map), o.name, o.phone, o.addr, o.memo, (o.items || []).map(itemText).join(', '), t.count, t.goods, t.ship, t.total, PAY[o.pay] || ''];
    });
  }
  const ITEM_HEAD = ['주문 번호', '주문 시각', '상태', '라인', '옷', '사이즈', '수량', '단가', '금액'];
  /* 옷 한 벌 종류 = 한 줄: 무엇이 몇 장 팔렸는지 셀 때 */
  function itemRows(orders, map) {
    const rows = [];
    [...orders].sort((a, b) => (b.ts || 0) - (a.ts || 0)).forEach(o => (o.items || []).forEach(c => {
      const p = parseProduct(c.pid), it = p && item(p.itemId); if (!it) return;
      rows.push([o.no, o.at, statusOf(o, map), LINES[p.line].line, DESIGNS[p.design].main ? it.name : DESIGNS[p.design].name + ' ' + it.name, c.size, c.qty, it.price, it.price * c.qty]);
    }));
    return rows;
  }
  /* 취소 뺀 주문 수·매출, 상태별 건수 */
  function sellerSummary(orders, map) {
    const by = {}; STATUS.forEach(s => by[s] = 0);
    let sales = 0, count = 0;
    orders.forEach(o => { const s = statusOf(o, map); by[s]++; if (s !== '취소') { count++; sales += totals(o.items || []).total; } });
    return { count, sales, by };
  }

  /* ── 취향 입력 (선택 기능): 질문 3개 → 그림 하나 추천. 안 해도 주문할 수 있다. ── */
  const PICK_Q = [
    { key: 'who', title: '누가 입나요?', hint: '고르는 대로 옷 종류를 맞춰 드려요.', opts: [
      { v: 'me', t: '나 혼자 입어요', s: '내가 편하게 입을 옷이 필요한 분께' },
      { v: 'pair', t: '친구·연인과 같이 입어요', s: '같은 그림으로 맞춰 입고 싶은 분께' },
      { v: 'gift', t: '가족에게 선물해요', s: '받는 분이 부담 없이 입을 옷을 찾는 분께' } ] },
    { key: 'color', title: '무슨 색을 좋아하나요?', hint: '그림의 분위기 색이에요. 나중에 언제든 바꿀 수 있어요.', opts: [
      { v: 'dark', t: '검정·남색', s: '차분하고 진한 색을 좋아하는 분께' },
      { v: 'light', t: '흰색·베이지', s: '밝고 부드러운 색을 좋아하는 분께' },
      { v: 'natural', t: '초록·갈색', s: '자연스러운 색을 좋아하는 분께' },
      { v: 'point', t: '빨강·노랑', s: '눈에 띄는 색을 좋아하는 분께' } ] },
    { key: 'season', title: '계절은 언제 입나요?', hint: '잘 모르겠으면 사계절을 골라도 괜찮아요.', opts: [
      { v: 'spring', t: '봄', s: '한라 라인' }, { v: 'summer', t: '여름', s: '바당 라인' },
      { v: 'autumn', t: '가을', s: '돌 라인' }, { v: 'winter', t: '겨울', s: '동백 라인' },
      { v: 'all', t: '사계절 내내', s: '지금 계절 라인으로 골라 드려요' } ] }
  ];
  /* 그림마다 분위기 색 (그림의 큰 색을 보고 정한 값) */
  const TONE = { spring: 'natural', canola: 'point', pony: 'natural', pig: 'dark', summer: 'point', haenyeo: 'dark', dolphin: 'dark', biyang: 'light',
    autumn: 'light', chogajip: 'natural', gamgyul: 'point', winter: 'point', noru: 'light', jusang: 'dark' };
  const TONE_NAME = { dark: '검정·남색', light: '흰색·베이지', natural: '초록·갈색', point: '빨강·노랑' };
  /* 점수 규칙 (docs/추천규칙.md 와 같은 값): 계절 +3, 색 +2, 입는 사람 +1. 사계절을 골랐으면 지금 계절 +2, 나머지 +1 */
  const SCORE = { season: 3, seasonNow: 2, seasonAll: 1, color: 2, who: 1 };
  const CUTE = ['canola', 'pony', 'pig', 'dolphin', 'gamgyul'];
  const WHO_FIT = { me: d => !d.main, pair: d => CUTE.includes(d.id), gift: d => d.main };
  const WHO_WORD = { me: '남들과 다른 그림', pair: '같이 입기 좋은 귀여운 그림', gift: '알아보기 쉬운 대표 그림' };
  function itemFor(a, line) { return line === 'summer' ? 'tee' : a.who === 'pair' ? 'mtm' : a.who === 'gift' ? 'hood' : ({ spring: 'tee', autumn: 'mtm', winter: 'hood' })[line]; }
  function recommend(a, month, n) {
    const now = lineOfMonth(month), all = !LINES[a.season];
    const rows = DESIGN_LIST.map((d, i) => {
      let score = 0; const why = [];
      if (!all && d.line === a.season) { score += SCORE.season; why.push(LINES[d.line].name + ' 라인'); }
      if (all) { if (d.line === now) { score += SCORE.seasonNow; why.push('지금 계절(' + LINES[now].name + ') 라인'); } else score += SCORE.seasonAll; }
      if (TONE[d.id] === a.color) { score += SCORE.color; why.push(TONE_NAME[a.color] + ' 느낌'); }
      if (WHO_FIT[a.who] && WHO_FIT[a.who](d)) { score += SCORE.who; why.push(WHO_WORD[a.who]); }
      const itemId = itemFor(a, d.line);
      return { design: d.id, line: d.line, itemId, pid: productId(d.id, itemId), score, i,
        reason: why.length ? why.join(', ') + '이라서 골랐어요.' : '고른 답에 맞는 점은 적지만, 둘러보기 좋아서 골랐어요.' };
    });
    return rows.sort((x, y) => y.score - x.score || x.i - y.i).slice(0, n || 3);
  }

  /* 입기 좋은 때, 친구에게 보낼 글 */
  const LINE_MONTHS = { spring: '3~5월', summer: '6~8월', autumn: '9~11월', winter: '12~2월' };
  const wearTime = line => LINES[line].name + ' (' + LINE_MONTHS[line] + ')';
  function shareText(rs, picked) {
    const head = ['모다들엉에서 옷을 추천받았어요.'];
    if (picked) head.push('고른 취향: ' + picked);
    const body = rs.map((r, k) => { const it = item(r.itemId); return (k + 1) + '. ' + designLabel(r.design) + ' ' + it.name + ' (' + won(it.price) + ')\n   이유: ' + r.reasonText; });
    return head.join('\n') + '\n\n' + body.join('\n') + '\n\n제주를 입다, 제주를 기억하다 - 모다들엉';
  }

  window.ModaLogic = { PICK_Q, TONE, SCORE, recommend, LINE_MONTHS, wearTime, shareText, LINES, LINE_ORDER, DESIGNS, DESIGN_LIST, designsOf, designLabel, ITEMS, SIZES, SIZE_TABLE, SHIP_FEE, FREE_SHIP, PAY, STATUS,
    won, item, productId, parseProduct, lineOfMonth, totals, addToCart, recommendSize, checkOrder, orderNo, orderCode,
    statusOf, itemText, ORDER_HEAD, orderRows, ITEM_HEAD, itemRows, sellerSummary };
})();
