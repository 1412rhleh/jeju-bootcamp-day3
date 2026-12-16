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
  let tab = "plan", onboardStep = 0, temp = {};
  function setTab(t) { tab = t; document.querySelectorAll(".tabbar button").forEach(b => b.classList.toggle("on", b.dataset.tab === t)); render(); }

  function render() {
    const v = $("#view");
    $("#tabbar").hidden = !S.prefs;
    if (!S.prefs) { v.innerHTML = onboardView(); return; }
    v.innerHTML = tab === "route" ? routeView() : tab === "saved" ? savedView() : planView();
  }

  function onboardView() {
    const q = onboardStep === 0
      ? { step: "1 / 2", title: "내일 누구와 오르나요?", key: "with", opts: WITH }
      : { step: "2 / 2", title: "오름에서 무엇을 하고 싶나요?", key: "goal", opts: GOAL };
    return `<section class="onboard">
      <div class="step">${q.step}</div><h1>${q.title}</h1>
      <div class="choices">${Object.entries(q.opts).map(([k, [em, t, s]]) =>
        `<button class="choice${temp[q.key] === k ? " on" : ""}" data-act="answer" data-key="${q.key}" data-v="${k}"><span class="em">${em}</span><span>${t}${s ? `<small>${s}</small>` : ""}</span></button>`).join("")}</div>
      <button class="skip" data-act="skip">건너뛰기 (친구·연인과, 풍경 산책으로 볼게요)</button>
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
      <div class="chips">${Object.entries(WITH).map(([k, [em, t]]) => `<button class="chip${p.with === k ? " on" : ""}" data-act="pref" data-key="with" data-v="${k}">${em} ${t}</button>`).join("")}</div>
      <div class="chips" style="padding-top:0">${Object.entries(GOAL).map(([k, [em, t]]) => `<button class="chip${p.goal === k ? " on" : ""}" data-act="pref" data-key="goal" data-v="${k}">${em} ${t}</button>`).join("")}</div>
      ${weatherNotice()}
      ${good.map(r => oreumCard(r, p)).join("")}
      ${notFit.length ? `<div class="section-title">${p.with === "parents" ? "부모님과" : "아이와"} 가기엔 힘들 수 있어요</div>${notFit.map(r => oreumCard(r, p)).join("")}` : ""}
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
      <div class="hero"><div class="s">${dayLabel(parts)} · ${WITH[p.with][1]} · ${GOAL[p.goal][1]}</div><div class="big">${esc(headline)}</div></div>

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
      <button class="btn" style="margin:0 16px;width:calc(100% - 32px)" data-act="reset">처음 질문 다시 하기</button>`;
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
      if (onboardStep === 0) { onboardStep = 1; render(); }
      else { S.prefs = { with: temp.with, goal: temp.goal, move: "car" }; save(); render(); loadWeather(); }
    } else if (act === "skip") { S.prefs = { with: "couple", goal: "walk", move: "car" }; save(); render(); loadWeather(); }
    else if (act === "pref") { S.prefs[el.dataset.key] = el.dataset.v; save(); render(); }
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
    else if (act === "reset") { S.prefs = null; onboardStep = 0; temp = {}; save(); setTab("plan"); }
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
