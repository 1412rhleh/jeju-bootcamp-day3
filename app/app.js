// 오름 도우미 — 화면
(function () {
  const L = window.OreumLogic, OREUMS = window.OREUMS;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const byId = id => OREUMS.find(o => o.id === id);

  // ---------- 저장 (이 휴대폰 안에만) ----------
  const KEY = "oreum-helper-v1";
  const store = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  const S = Object.assign({ prefs: null, saved: [], dayOffset: 1, drive: 20, routeId: null, alarms: [] }, store);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 저장이 막힌 브라우저 */ } };

  const WITH = { parents: ["👵", "부모님과", "무릎·경사가 걱정돼요"], kids: ["🧒", "아이와", "계단·화장실이 걱정돼요"], couple: ["💑", "친구·연인과", ""], alone: ["🚶", "혼자", ""] };
  const GOAL = { sun: ["🌅", "일출·일몰 보기", "정상에서 해를 보고 싶어요"], walk: ["🌾", "풍경 보며 산책", "가볍게 걷고 싶어요"], hike: ["🥾", "땀 나게 걷기", "오래 걷고 싶어요"] };
  const MOVE = { car: ["🚗", "렌터카"], bus: ["🚌", "버스"], taxi: ["🚕", "택시"] };

  // 취향 질문 4개 (말투: docs/콘셉트.md)
  const TASTE = [
    { key: "with", title: "누구와 가나요?", hint: "같이 걷는 사람에 맞춰 길을 골라 드릴게요.", opts: {
      parents: ["👵", "부모님과", "무릎과 경사가 걱정되시죠"], kids: ["🧒", "아이와", "계단과 화장실이 걱정되시죠"],
      couple: ["💑", "친구·연인과", "사진도 남기고 싶어요"], alone: ["🚶", "혼자", "내 걸음대로 걷고 싶어요"] } },
    { key: "walk", title: "얼마나 걸을 수 있나요?", hint: "오르고 내려오는 시간을 합쳐서 생각해 주세요.", opts: {
      light: ["🌱", "30~40분쯤 가볍게", "처음이거나 천천히 걷고 싶어요"], normal: ["🙂", "1시간쯤", "오르막이 조금 있어도 괜찮아요"],
      long: ["🥾", "오래 걸어도 좋아요", "가파른 길도 즐겨요"] } },
    { key: "time", title: "시간은 얼마나 있나요?", hint: "주차하고 쉬는 시간까지 넣어서 계산해요.", opts: {
      "1h": ["⏱", "1시간쯤", "다른 일정 사이에 잠깐 들러요"], "2h": ["☕", "2시간쯤", "오름 하나를 여유 있게 보고 싶어요"],
      half: ["🌤", "반나절", "분화구 둘레까지 천천히 돌아요"] } },
    { key: "view", title: "어떤 풍경을 보고 싶나요?", hint: "보고 싶은 풍경이 있는 오름을 먼저 보여 드릴게요.", opts: {
      sun: ["🌅", "해 뜨고 지는 하늘", "일출이나 일몰을 보고 싶어요"], grass: ["🌾", "억새와 초원", "바람에 흔들리는 들판을 걷고 싶어요"],
      crater: ["🌋", "둥근 분화구", "오름 꼭대기의 움푹한 곳을 보고 싶어요"], sea: ["🌊", "바다가 보이는 곳", "정상에서 바다를 내려다보고 싶어요"] } },
  ];
  const TAG_PREFIX = { walk: "걷기 ", time: "시간 " };
  const tasteText = p => TASTE.map(q => q.opts[p[q.key]] ? (TAG_PREFIX[q.key] || "") + q.opts[p[q.key]][1] : "").filter(Boolean);

  // ---------- 날짜 ----------
  function dayParts(offset) {
    const now = new Date(Date.now() + 9 * 3600000);          // 한국 시간
    const t = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset));
    return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()];
  }
  const dateStr = p => `${p[0]}-${String(p[1]).padStart(2, "0")}-${String(p[2]).padStart(2, "0")}`;
  const dayLabel = p => {
    const wd = "일월화수목금토"[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()];
    return `${p[1]}월 ${p[2]}일 (${wd})`;
  };

  // ---------- 날씨 (Open-Meteo, 키 없이 쓰는 공개 예보) ----------
  let weather = { status: "idle", byDate: {} };   // byDate[dateStr][id] = 시간별
  async function loadWeather() {
    if (weather.status === "loading" || weather.status === "ok") return;
    weather.status = "loading";
    const url = "https://api.open-meteo.com/v1/forecast?" + new URLSearchParams({
      latitude: OREUMS.map(o => o.lat).join(","), longitude: OREUMS.map(o => o.lon).join(","),
      elevation: OREUMS.map(o => o.elevation).join(","),
      hourly: "visibility,cloud_cover_low,cloud_cover,wind_speed_10m,wind_gusts_10m,precipitation_probability",
      wind_speed_unit: "ms", timezone: "Asia/Seoul", forecast_days: "3"
    });
    try {
      const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch(url, { signal: ctrl.signal }); clearTimeout(timer);
      if (!res.ok) throw new Error("HTTP " + res.status);
      let json = await res.json(); if (!Array.isArray(json)) json = [json];
      for (const off of [0, 1, 2]) {
        const ds = dateStr(dayParts(off)); weather.byDate[ds] = {};
        OREUMS.forEach((o, i) => { const d = L.pickDay(json[i], ds); if (d) weather.byDate[ds][o.id] = d; });
      }
      weather.status = "ok"; weather.at = new Date();
    } catch (e) {
      weather.status = "error"; weather.error = String(e.message || e);
    }
    render();
  }
  const weatherFor = parts => weather.byDate[dateStr(parts)] || {};

  // ---------- 화면 그리기 ----------
  // 예전(2문항) 취향만 저장돼 있으면 4문항을 다시 묻는다
  if (S.prefs && !S.prefs.view) S.prefs = null;
  let tab = "plan", tasting = !S.prefs, tasteStep = 0, temp = S.prefs ? { ...S.prefs } : {};
  function setTab(t) { tab = t; document.querySelectorAll(".tabbar button").forEach(b => b.classList.toggle("on", b.dataset.tab === t)); render(); }

  function render() {
    const v = $("#view");
    $("#tabbar").hidden = tasting;
    $("#app").classList.toggle("tasting", tasting);
    if (tasting) { v.innerHTML = tasteView(); window.scrollTo(0, 0); const h = v.querySelector("h1"); if (h) h.focus({ preventScroll: true }); return; }
    v.innerHTML = tab === "route" ? routeView() : tab === "saved" ? savedView() : planView();
  }

  // ---------- 취향 입력 (한 화면에 질문 하나) ----------
  function startTaste() { tasting = true; tasteStep = 0; temp = S.prefs ? { ...S.prefs } : {}; window.scrollTo(0, 0); render(); }
  function tasteView() {
    const q = TASTE[tasteStep], n = TASTE.length, last = tasteStep === n - 1, picked = temp[q.key];
    const canBack = tasteStep > 0 || !!S.prefs;
    return `<section class="taste" aria-label="취향 입력">
      <div class="taste-top">
        <button class="back-btn" data-act="tasteBack" ${canBack ? "" : "hidden"} aria-label="${tasteStep ? "이전 질문으로" : "홈으로 돌아가기"}">‹ 이전</button>
        <span class="count" aria-label="${n}개 중 ${tasteStep + 1}번째 질문">${tasteStep + 1} / ${n}</span>
      </div>
      <div class="progress" role="progressbar" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${tasteStep + 1}">
        ${TASTE.map((_, i) => `<i class="${i <= tasteStep ? "on" : ""}"></i>`).join("")}</div>
      <h1 tabindex="-1">${q.title}</h1>
      <p class="hint">${q.hint}</p>
      <div class="choices" role="radiogroup" aria-label="${q.title}">${Object.entries(q.opts).map(([k, [em, t, s]]) =>
        `<button class="choice${picked === k ? " on" : ""}" role="radio" aria-checked="${picked === k}" data-act="answer" data-key="${q.key}" data-v="${k}"><span class="em">${em}</span><span>${t}<small>${s}</small></span></button>`).join("")}</div>
      <div class="taste-foot">
        ${last
          ? `<button class="btn pri big" data-act="recommend" ${picked ? "" : "disabled"}>추천 받기</button>${picked ? "" : `<p class="small center">풍경을 하나 골라 주세요.</p>`}`
          : picked ? `<button class="btn" data-act="tasteNext">다음</button>` : `<p class="small center">하나를 고르면 다음 질문으로 넘어가요.</p>`}
        <p class="small center">고른 답은 나중에 언제든 바꿀 수 있어요.</p>
      </div>
    </section>`;
  }

  function weatherNotice() {
    if (weather.status === "loading") return `<div class="notice info">정상 날씨 예보를 불러오는 중이에요…</div>`;
    if (weather.status === "error") return `<div class="notice">정상 날씨를 불러오지 못했어요. 인터넷 연결을 확인해 주세요. 일출 시각과 난이도로만 정렬했어요. <button class="chip" data-act="retry">다시 시도</button></div>`;
    return "";
  }

  function fitLine(r, withWho) {
    if (withWho !== "parents" && withWho !== "kids") return "";
    const who = withWho === "parents" ? "부모님과" : "아이와";
    const cls = r.fit === "ok" ? "" : r.fit;
    return `<div class="fitline ${cls}">${who}: ${esc(r.o.tip[withWho])}</div>`;
  }

  function oreumCard(r, prefs) {
    const o = r.o, isSet = o.sun === "sunset";
    const sunLabel = prefs.goal === "sun" ? (isSet ? "일몰" : "일출") : "일출";
    const sunMin = prefs.goal === "sun" && isSet ? r.sun.sunset : r.sun.sunrise;
    const d = r.desc;
    const wLabel = r.w ? `<b>${d.icon} ${d.label}</b>${prefs.goal === "sun" ? `${String(r.hour).padStart(2, "0")}시 기준` : "오전 10시 기준"}` : `<b>· 예보 없음</b>&nbsp;`;
    const starOn = S.saved.includes(o.id);
    return `<div class="card" data-act="open" data-id="${o.id}" role="button" tabindex="0" aria-label="${esc(o.name)} 자세히 보기">
      <div class="h"><span class="name">${esc(o.name)}</span><span><span class="area">${esc(o.area)}</span>
        <button class="star" data-act="star" data-id="${o.id}" aria-label="${starOn ? "저장 취소" : "저장"}">${starOn ? "★" : "☆"}</button></span></div>
      <div class="minis">
        <div class="mini ${r.w ? d.tone : "none"}">정상 날씨${wLabel}</div>
        <div class="mini ${prefs.goal === "sun" ? (r.w ? d.tone : "none") : "none"}">${sunLabel}<b>${L.hhmm(sunMin)}</b>${prefs.goal === "sun" && r.w ? `보일 가능성 ${d.view}` : "&nbsp;"}</div>
        <div class="mini lv-${o.level}">난이도<b>${o.level}${o.steep ? " · 가파름" : ""}</b>${o.walkMin}~${o.walkMax}분</div>
      </div>
      ${r.limit ? `<div class="fitline no">${esc(r.limit)}</div>` : r.why && r.fit !== "no" ? `<div class="whyline">✔ ${esc(r.why)}</div>` : ""}
      ${fitLine(r, prefs.with)}
    </div>`;
  }

  function planView() {
    const p = S.prefs, parts = dayParts(S.dayOffset);
    const { good, notFit } = L.rank(OREUMS, p, parts, weatherFor(parts));
    const sortName = { sun: "일출·일몰 보기 좋은 순", walk: "쉬운 순", hike: "오래 걷는 순" }[p.goal];
    return `<header class="top"><h1>${S.dayOffset ? "내일" : "오늘"} 어디 오를까요?</h1><p class="sub">${dayLabel(parts)} · ${sortName}</p></header>
      <div class="row"><div class="seg" role="tablist">
        <button class="${S.dayOffset === 0 ? "on" : ""}" data-act="day" data-v="0">오늘</button>
        <button class="${S.dayOffset === 1 ? "on" : ""}" data-act="day" data-v="1">내일</button></div></div>
      <section class="mytaste" aria-label="내 취향">
        <div><b>내 취향</b><div class="tags">${tasteText(p).map(t => `<span>${esc(t)}</span>`).join("")}</div></div>
        <button class="btn" data-act="taste">취향 다시 고르기</button>
      </section>
      ${weatherNotice()}
      ${p.view && good.length && !good.some(r => r.match) ? `<div class="notice">'${esc(L.VIEW_NAME[p.view])}' 풍경이 있는 오름은 이번 걷기·시간에 맞지 않아 아래에 따로 두었어요.</div>` : ""}
      ${good.length ? `<div class="section-title">취향에 맞는 오름 ${good.length}곳</div>` : `<div class="notice">고른 취향에 딱 맞는 오름이 없어요. 아래 오름 중에서 짧게 다녀오거나, 취향을 바꿔 보세요.</div>`}
      ${good.map(r => oreumCard(r, p)).join("")}
      ${notFit.length ? `<div class="section-title">이번에는 맞지 않을 수 있어요</div>${notFit.map(r => oreumCard(r, p)).join("")}` : ""}
      <p class="small pad" style="margin:4px 0 16px">정상 날씨: Open-Meteo 예보 · 일출·일몰: 천문 계산 · 걷는 시간: 오름 소개 자료 기준이며 걸음에 따라 달라요.</p>`;
  }

  // ---------- 오름 상세 (입구 → 난이도 → 정상 날씨, 오르는 순서대로) ----------
  function detailView(id) {
    const o = byId(id), p = S.prefs, parts = dayParts(S.dayOffset);
    const sun = L.sunTimes(parts[0], parts[1], parts[2], o.lat, o.lon);
    const day = weatherFor(parts)[o.id];
    const isSet = o.sun === "sunset";
    const sunMin = isSet ? sun.sunset : sun.sunrise;
    const keyH = L.keyHour(o, p.goal, sun);
    const kd = L.describeHour(day ? day[keyH] : null);
    const fit = L.fit(o, p.with);
    const dep = L.departure(o, sunMin, p.with, Number(S.drive) || 0);
    const alarmAt = dep.leave - 60;

    const headline = (() => {
      const a = p.goal === "sun"
        ? (day ? `${isSet ? "일몰" : "일출"}이 보일 가능성 ${kd.view}` : `${isSet ? "일몰" : "일출"} ${L.hhmm(sunMin)}`)
        : (day ? `오전 정상 날씨 ${kd.label}` : `난이도 ${o.level}`);
      const b = p.with === "parents" || p.with === "kids"
        ? (fit === "ok" ? `${WITH[p.with][1]} 오르기 괜찮아요` : fit === "caution" ? `${WITH[p.with][1]} 천천히 오르세요` : `${WITH[p.with][1]} 가기엔 힘들어요`)
        : `걷는 시간 ${o.walkMin}~${o.walkMax}분`;
      return `${a}, ${b}`;
    })();

    const hours = day ? Object.keys(day).map(Number).filter(h => h >= 5 && h <= 19).map(h => {
      const d = L.describeHour(day[h]);
      return `<div class="hour ${d.tone}${h === keyH ? " key" : ""}"><span class="i">${d.icon}</span><b>${h}시</b>${d.label}<br>${day[h].wind != null ? Math.round(day[h].wind) + "m/s" : ""}</div>`;
    }).join("") : "";

    return `<div class="bar"><button class="back" data-act="close" aria-label="뒤로">‹</button><b>${esc(o.name)}</b>
        <button class="star" data-act="star" data-id="${o.id}" aria-label="저장">${S.saved.includes(o.id) ? "★" : "☆"}</button></div>
      <div class="hero"><div class="s">${dayLabel(parts)} · ${WITH[p.with][1]} · ${esc(L.VIEW_NAME[p.view] || GOAL[p.goal][1])}</div><div class="big">${esc(headline)}</div></div>

      <section class="box"><h2>🚩 입구·주차장<span class="tag">1단계 · 기슭</span></h2>
        <dl class="kv"><dt>주소</dt><dd>${esc(o.address)}</dd><dt>찾아가기</dt><dd>오름 이름이 아니라 <b>'${esc(o.name)} 주차장'</b>을 목적지로 하세요.</dd></dl>
        <button class="btn pri" data-act="route" data-id="${o.id}">입구로 길 찾기</button>
      </section>

      <section class="box${p.goal !== "sun" ? " focus" : ""}"><h2>🥾 난이도<span class="tag">2단계 · 탐방로</span></h2>
        <dl class="kv"><dt>난이도</dt><dd><b>${o.level}</b>${o.steep ? " · 경사가 가파른 구간 있음" : ""}</dd><dt>걷는 시간</dt><dd>${esc(o.walk)}</dd><dt>정상까지</dt><dd>약 ${o.upMin}분${p.with === "parents" || p.with === "kids" ? ` (${WITH[p.with][1]}면 ${Math.round(o.upMin * 1.5)}분쯤)` : ""}</dd><dt>길</dt><dd>${esc(o.path)}</dd></dl>
        ${p.with === "parents" || p.with === "kids" ? `<div class="fitline ${fit === "ok" ? "" : fit}">${esc(o.tip[p.with])}</div>` : ""}
        ${o.notes.length ? `<ul class="notes">${o.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
      </section>

      <section class="box${p.goal === "sun" ? " focus" : ""}"><h2>⛰ 정상 날씨·${isSet ? "일몰" : "일출"}<span class="tag">3단계 · 정상</span></h2>
        <dl class="kv"><dt>일출</dt><dd><b>${L.hhmm(sun.sunrise)}</b></dd><dt>일몰</dt><dd><b>${L.hhmm(sun.sunset)}</b></dd>
          ${day ? `<dt>${keyH}시 정상</dt><dd>${kd.icon} ${kd.label} · ${p.goal === "sun" ? `해가 보일 가능성 <b>${kd.view}</b>` : `시야 ${kd.view === "높음" ? "좋음" : kd.view === "낮음" ? "나쁨" : "보통"}`}</dd>` : ""}</dl>
        ${day ? `<div class="hours" aria-label="시간대별 정상 날씨">${hours}</div><p class="small" style="margin:4px 0 0">숫자는 바람 세기(초속). 해발 ${o.elevation}m 기준 예보예요.</p>`
              : `<div class="notice" style="margin:8px 0 0">${weather.status === "loading" ? "예보를 불러오는 중이에요." : "정상 날씨 예보가 없어요. 인터넷 연결을 확인해 주세요."}</div>`}
        <h2 style="margin-top:14px;font-size:15px">${isSet ? "일몰" : "일출"}에 맞춰 가려면</h2>
        <div class="field">숙소에서 차로 <input type="number" min="0" max="180" value="${esc(S.drive)}" data-act="drive" aria-label="숙소에서 주차장까지 걸리는 분"> 분</div>
        <div class="timeline">
          <div><b>${L.hhmm(dep.leave)}</b> 숙소 출발</div>
          <div><b>${L.hhmm(dep.park)}</b> 주차장 도착</div>
          <div><b>${L.hhmm(dep.startClimb)}</b> 오르기 시작${p.with === "parents" || p.with === "kids" ? " (천천히 걷는 시간 포함)" : ""}</div>
          <div class="sun"><b>${L.hhmm(dep.summit)}</b> 정상 도착 · ${isSet ? "일몰" : "일출"} 10분 전</div>
        </div>
        <button class="btn" data-act="alarm" data-id="${o.id}" data-min="${alarmAt}">🔔 ${L.hhmm(alarmAt)}에 '정상 날씨 다시 보기' 알림 받기</button>
        <p class="small" style="margin:6px 0 0">알림 파일을 열면 휴대폰 캘린더에 들어가요. 출발 1시간 전에 이 화면을 다시 열어 바뀐 예보를 확인하세요.</p>
      </section>`;
  }

  // ---------- 길 찾기 ----------
  function routeView() {
    const id = S.routeId || S.saved[0] || OREUMS[0].id;
    const o = byId(id), move = S.prefs.move || "car", r = L.routeFor(o, move);
    return `<header class="top"><h1>입구까지 길 찾기</h1><p class="sub">무엇을 타고 가느냐에 따라 출발점이 달라요</p></header>
      <div class="pad"><label class="small" for="routeSel">어느 오름에 가나요?</label>
        <select id="routeSel" data-act="routeSel" style="width:100%;font:inherit;padding:10px;border-radius:12px;border:1px solid var(--line);margin:4px 0 10px;background:#fff">
          ${OREUMS.map(x => `<option value="${x.id}"${x.id === id ? " selected" : ""}>${esc(x.name)}${S.saved.includes(x.id) ? " ★" : ""}</option>`).join("")}</select></div>
      <div class="chips">${Object.entries(MOVE).map(([k, [em, t]]) => `<button class="chip${move === k ? " on" : ""}" data-act="move" data-v="${k}">${em} ${t}</button>`).join("")}</div>
      <section class="box"><h2>${MOVE[move][0]} ${esc(r.title)}</h2>
        <ol class="steps">${r.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
        ${r.showCard ? `<button class="btn dark" data-act="taxi" data-id="${o.id}">🚕 기사님께 보여 주기 (큰 글씨)</button>` : ""}
        ${r.links.map(([t, u], i) => `<a class="btn${i === 0 && !r.showCard ? " pri" : ""}" href="${u}" target="_blank" rel="noopener">${esc(t)}</a>`).join("")}
        <p class="small" style="margin:8px 0 0">지도 앱에서 '${esc(r.search)}'을(를) 찾아 줘요. 정확한 입구 위치와 입구 사진은 아직 앱에 없어요.</p>
      </section>
      ${o.notes.length ? `<div class="notice">${o.notes.map(esc).join("<br>")}</div>` : ""}`;
  }

  function savedView() {
    const list = S.saved.map(byId).filter(Boolean);
    const p = S.prefs, parts = dayParts(S.dayOffset);
    const ranked = L.rank(list, p, parts, weatherFor(parts));
    const rows = [...ranked.good, ...ranked.notFit];
    return `<header class="top"><h1>저장한 오름</h1><p class="sub">별(☆)을 눌러 저장한 오름이 여기 모여요</p></header>
      ${rows.length ? rows.map(r => oreumCard(r, p)).join("") : `<div class="empty">아직 저장한 오름이 없어요.<br>내일 계획에서 ☆를 눌러 보세요.</div>`}
      ${S.alarms.length ? `<div class="section-title">받아 둔 알림</div>${S.alarms.slice(-5).reverse().map(a => `<div class="card" style="cursor:default">🔔 <b>${esc(a.when)}</b> · ${esc(a.name)} 정상 날씨 다시 보기</div>`).join("")}` : ""}
      <div class="section-title">설정</div>
      <button class="btn" style="margin:0 16px;width:calc(100% - 32px)" data-act="reset">취향 다시 고르기</button>`;
  }

  // ---------- 동작 ----------
  function openDetail(id) { const s = $("#sheet"); s.innerHTML = detailView(id); s.hidden = false; s.dataset.id = id; s.scrollTop = 0; }
  function refreshDetail() { const s = $("#sheet"); if (!s.hidden) { const y = s.scrollTop; s.innerHTML = detailView(s.dataset.id); s.scrollTop = y; } }
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2200); }

  function downloadIcs(o, mins) {
    const parts = dayParts(S.dayOffset);
    let [y, m, d] = parts;
    if (mins < 0) { const t = new Date(Date.UTC(y, m - 1, d - 1)); [y, m, d] = [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; }
    const text = L.icsAlarm(`${o.name} 정상 날씨 다시 보기`, "오름 도우미를 열어 바뀐 정상 날씨와 출발 시각을 확인하세요.", y, m, d, mins);
    const url = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
    const a = document.createElement("a"); a.href = url; a.download = `${o.name}_알림.ics`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    S.alarms.push({ id: o.id, name: o.name, when: `${m}/${d} ${L.hhmm(mins)}` }); save();
    toast(`${L.hhmm(mins)} 알림 파일을 받았어요`);
  }

  document.addEventListener("click", e => {
    const el = e.target.closest("[data-act]"); if (!el) return;
    const act = el.dataset.act;
    if (act === "answer") {
      temp[el.dataset.key] = el.dataset.v;
      if (tasteStep < TASTE.length - 1) { tasteStep++; }   // 1~3번은 고르면 바로 다음 질문으로
      render();
    }
    else if (act === "tasteNext") { if (tasteStep < TASTE.length - 1) tasteStep++; render(); }
    else if (act === "tasteBack") {
      if (tasteStep > 0) { tasteStep--; render(); }
      else if (S.prefs) { tasting = false; render(); }      // 첫 질문에서 이전 → 홈으로
    }
    else if (act === "recommend") {
      if (TASTE.some(q => !temp[q.key])) return;
      S.prefs = { with: temp.with, walk: temp.walk, time: temp.time, view: temp.view, goal: L.goalOf(temp), move: S.prefs?.move || "car" };
      save(); tasting = false; window.scrollTo(0, 0); setTab("plan"); loadWeather();
    }
    else if (act === "taste") startTaste();
    else if (act === "day") { S.dayOffset = Number(el.dataset.v); save(); render(); }
    else if (act === "star") {
      e.stopPropagation();
      const id = el.dataset.id, i = S.saved.indexOf(id);
      if (i >= 0) S.saved.splice(i, 1); else S.saved.push(id);
      save(); render(); refreshDetail(); toast(i >= 0 ? "저장을 취소했어요" : "저장했어요");
    }
    else if (act === "open") openDetail(el.dataset.id);
    else if (act === "close") { $("#sheet").hidden = true; }
    else if (act === "route") { S.routeId = el.dataset.id; save(); $("#sheet").hidden = true; setTab("route"); }
    else if (act === "move") { S.prefs.move = el.dataset.v; save(); render(); }
    else if (act === "taxi") {
      const o = byId(el.dataset.id); const d = document.createElement("div"); d.className = "taxi";
      d.innerHTML = `<div class="n">${esc(o.name)}<br>주차장으로 가 주세요</div><div class="a">${esc(o.address)}</div><div class="p">탐방로 입구 앞에 내려 주세요</div><button data-act="taxiClose">닫기</button>`;
      document.body.append(d);
    }
    else if (act === "taxiClose") el.closest(".taxi").remove();
    else if (act === "alarm") downloadIcs(byId(el.dataset.id), Number(el.dataset.min));
    else if (act === "retry") { weather.status = "idle"; loadWeather(); render(); }
    else if (act === "reset") startTaste();
  });
  document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches(".card[data-act=open]")) { e.preventDefault(); openDetail(e.target.dataset.id); } });
  document.addEventListener("change", e => {
    if (e.target.matches("[data-act=routeSel]")) { S.routeId = e.target.value; save(); render(); }
    if (e.target.matches("[data-act=drive]")) { S.drive = Math.max(0, Math.min(180, Number(e.target.value) || 0)); save(); refreshDetail(); }
  });
  document.querySelectorAll(".tabbar button").forEach(b => b.addEventListener("click", () => setTab(b.dataset.tab)));

  // 날씨가 다 오면 열려 있는 상세도 새로 그린다
  const _render = render; render = function () { _render(); refreshDetail(); };

  render();
  if (S.prefs) loadWeather();
  window.__oreumApp = { S, weather, render, openDetail };
})();
