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
    winter: { name: '겨울', line: '동박', word: '혼저옵서예', bg: '#f3ece8', soft: '#e8dbd5', ink: '#2a1715', acc: '#a3222a', shirt: '#fbf7f3',
      intro: '가지 위로 활짝 핀 동백을 그렸어요.', motif: '동백꽃 · 꽃잎', detail: '소매·밑단에 꽃잎 무늬' }
  };
  const LINE_ORDER = ['spring', 'summer', 'autumn', 'winter'];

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
  const productId = (line, itemId) => line + '-' + itemId;
  const parseProduct = pid => { const [line, itemId] = String(pid).split('-'); return LINES[line] && item(itemId) ? { line, itemId } : null; };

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
  const itemText = c => { const p = parseProduct(c.pid), it = p && item(p.itemId); return it ? LINES[p.line].line + ' ' + it.name + ' ' + c.size + ' × ' + c.qty : '알 수 없는 상품'; };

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
      rows.push([o.no, o.at, statusOf(o, map), LINES[p.line].line, it.name, c.size, c.qty, it.price, it.price * c.qty]);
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

  window.ModaLogic = { LINES, LINE_ORDER, ITEMS, SIZES, SIZE_TABLE, SHIP_FEE, FREE_SHIP, PAY, STATUS,
    won, item, productId, parseProduct, lineOfMonth, totals, addToCart, recommendSize, checkOrder, orderNo, orderCode,
    statusOf, itemText, ORDER_HEAD, orderRows, ITEM_HEAD, itemRows, sellerSummary };
})();
