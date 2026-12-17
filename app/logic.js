// 화면과 상관없는 계산만 모아 둔 파일 (test.html 에서 자동 테스트한다)
(function (root) {
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

  // 해 뜨는/지는 시각 (NOAA 근사식). 반환: 그날 0시부터 몇 분째인지 (한국 시간)
  function sunTimes(y, m, d, lat, lon, tz = 9) {
    const start = Date.UTC(y, 0, 1), day = Math.round((Date.UTC(y, m - 1, d) - start) / 86400000) + 1;
    const g = 2 * Math.PI / 365 * (day - 1);
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const cosH = Math.cos(rad(90.833)) / (Math.cos(rad(lat)) * Math.cos(decl)) - Math.tan(rad(lat)) * Math.tan(decl);
    const ha = deg(Math.acos(Math.max(-1, Math.min(1, cosH))));
    const rise = 720 - 4 * (lon + ha) - eq + tz * 60;
    const set = 720 - 4 * (lon - ha) - eq + tz * 60;
    return { sunrise: Math.round(rise), sunset: Math.round(set) };
  }

  const hhmm = mins => {
    const t = ((Math.round(mins) % 1440) + 1440) % 1440;
    return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
  };

  // 한 시간의 정상 날씨를 사람이 읽는 말로
  // w: { visibility(m), cloudLow(%), cloud(%), wind(m/s), gust(m/s), rain(강수확률 %) }
  function describeHour(w) {
    if (!w) return { label: "정보 없음", icon: "·", view: "모름", tone: "none" };
    const fog = w.visibility != null && w.visibility < 2000;
    const rain = w.rain != null && w.rain >= 60;
    const windy = (w.wind != null && w.wind >= 9) || (w.gust != null && w.gust >= 14);
    let label, icon;
    if (fog) { label = "안개"; icon = "🌫"; }
    else if (rain) { label = "비 가능"; icon = "🌧"; }
    else if (windy) { label = "바람 강함"; icon = "💨"; }
    else if (w.cloud >= 80) { label = "흐림"; icon = "☁"; }
    else if (w.cloud >= 40) { label = "구름 조금"; icon = "🌤"; }
    else { label = "맑음"; icon = "☀"; }
    let view;
    if (fog || rain || (w.cloudLow != null && w.cloudLow >= 80)) view = "낮음";
    else if ((w.visibility == null || w.visibility >= 10000) && (w.cloudLow ?? 0) < 40 && (w.rain ?? 0) < 30 && (w.cloud ?? 0) < 70) view = "높음";
    else view = "보통";
    const tone = view === "높음" ? "good" : view === "낮음" ? "bad" : "mid";
    return { label, icon, view, tone, windy };
  }

  // Open-Meteo 응답에서 날짜 하나의 시간별 날씨를 꺼낸다. 반환: { 0..23: w }
  function pickDay(json, dateStr) {
    const h = json && json.hourly; if (!h || !h.time) return null;
    const out = {};
    h.time.forEach((t, i) => {
      if (!t.startsWith(dateStr)) return;
      out[Number(t.slice(11, 13))] = {
        visibility: h.visibility?.[i], cloudLow: h.cloud_cover_low?.[i], cloud: h.cloud_cover?.[i],
        wind: h.wind_speed_10m?.[i], gust: h.wind_gusts_10m?.[i], rain: h.precipitation_probability?.[i]
      };
    });
    return Object.keys(out).length ? out : null;
  }

  // 그 오름에서 '볼 시각'의 날씨 (일출 오름은 일출 시각, 일몰 오름은 일몰 시각, 산책은 낮 10시)
  function keyHour(o, goal, sun) {
    if (goal === "sun") return Math.floor((o.sun === "sunset" ? sun.sunset : sun.sunrise) / 60);
    return 10;
  }

  const gentleWith = w => w === "parents" || w === "kids";
  // 동행에 맞는지: ok / caution / no
  function fit(o, withWho) {
    if (!gentleWith(withWho)) return "ok";
    if (o.level === "힘듦") return "no";
    if (o.steep) return withWho === "parents" ? "no" : "caution";
    if (o.stairs) return "caution";
    return "ok";
  }

  const LEVEL = { "쉬움": 0, "보통": 1, "힘듦": 2 };
  const VIEW = { "높음": 0, "보통": 1, "모름": 1.5, "낮음": 2 };

  // ---------- 취향 질문 4개 ----------
  // walk: 얼마나 걸을 수 있나요? / time: 시간은 얼마나 있나요? / view: 어떤 풍경을 보고 싶나요?
  const WALK_MAX = { light: 40, normal: 60, long: Infinity };      // 왕복으로 걸을 수 있는 분
  const TIME_MIN = { "1h": 60, "2h": 120, half: 240 };              // 오름에서 쓸 수 있는 분
  const EXTRA = 20;                                                 // 주차·쉬는 시간
  const VIEW_NAME = { sun: "해 뜨고 지는 하늘", grass: "억새와 초원", crater: "둥근 분화구", sea: "바다가 보이는 곳" };

  // 예전 2문항 목록 정렬 방식(goal)을 4문항 답에서 정한다
  function goalOf(t) { return t.view === "sun" ? "sun" : t.walk === "long" ? "hike" : "walk"; }

  // 걷기·시간 때문에 맞지 않으면 그 이유, 맞으면 ""
  function limitReason(o, prefs) {
    if (prefs.walk === "light" && (o.walkMin > WALK_MAX.light || o.level === "힘듦")) return `가볍게 걷기엔 길어요 (${o.walkMin}분 이상)`;
    if (prefs.walk === "normal" && o.walkMin > WALK_MAX.normal) return `1시간 넘게 걸어요 (${o.walkMin}~${o.walkMax}분)`;
    if (prefs.time && TIME_MIN[prefs.time] && o.walkMin + EXTRA > TIME_MIN[prefs.time]) return `${prefs.time === "1h" ? "1시간" : "2시간"} 안에 다녀오기 빠듯해요`;
    return "";
  }

  // 카드에 붙일 "왜 골랐는지" 한 줄
  function whyLine(o, prefs) {
    const out = [];
    if (prefs.view && (o.views || []).includes(prefs.view)) out.push(VIEW_NAME[prefs.view]);
    if (prefs.time && TIME_MIN[prefs.time]) {
      const left = TIME_MIN[prefs.time] - o.walkMax - EXTRA;
      out.push(left >= 0 ? `${prefs.time === "half" ? "반나절" : prefs.time === "1h" ? "1시간" : "2시간"} 안에 여유 있게` : `짧게 정상만 다녀오면 시간 안에`);
    }
    if (prefs.walk === "light" && o.level === "쉬움") out.push("완만한 길");
    if (prefs.walk === "long" && o.walkMax >= 60) out.push("오래 걸을 수 있는 길");
    return out.join(" · ");
  }

  // 목록 순서 정하기. weatherById: { id: 그날 시간별 날씨 } (없으면 날씨 빼고 정렬)
  function rank(oreums, prefs, dateParts, weatherById = {}) {
    const [y, m, d] = dateParts;
    const goal = prefs.goal || goalOf(prefs);
    prefs = Object.assign({}, prefs, { goal });
    const rows = oreums.map(o => {
      const sun = sunTimes(y, m, d, o.lat, o.lon);
      const hour = keyHour(o, prefs.goal, sun);
      const day = weatherById[o.id];
      const w = day ? day[hour] : null;
      const desc = describeHour(w);
      const limit = limitReason(o, prefs);
      const match = !!prefs.view && (o.views || []).includes(prefs.view);
      return { o, sun, hour, w, desc, fit: fit(o, prefs.with), limit, match, why: whyLine(o, prefs) };
    });
    const fitScore = r => r.fit === "ok" ? 0 : r.fit === "caution" ? 1 : 9;
    const base = {
      sun: (a, b) => fitScore(a) - fitScore(b) || VIEW[a.desc.view] - VIEW[b.desc.view] || LEVEL[a.o.level] - LEVEL[b.o.level],
      walk: (a, b) => fitScore(a) - fitScore(b) || LEVEL[a.o.level] - LEVEL[b.o.level] || VIEW[a.desc.view] - VIEW[b.desc.view] || a.o.walkMin - b.o.walkMin,
      hike: (a, b) => fitScore(a) - fitScore(b) || b.o.walkMax - a.o.walkMax || VIEW[a.desc.view] - VIEW[b.desc.view],
    }[prefs.goal] || ((a, b) => 0);
    // 보고 싶은 풍경이 있는 오름을 먼저, 그다음 동행·목적 기준
    rows.sort((a, b) => fitScore(a) - fitScore(b) || (b.match - a.match) || base(a, b));
    const ok = r => r.fit !== "no" && !r.limit;
    return { good: rows.filter(ok), notFit: rows.filter(r => !ok(r)) };
  }

  // 일출·일몰에 맞춰 거꾸로 계산한 시각표 (분 단위)
  function departure(o, sunMin, withWho, driveMin) {
    const mult = gentleWith(withWho) ? 1.5 : 1;
    const summit = sunMin - 10;                          // 해 뜨기 10분 전 정상 도착
    const startClimb = summit - Math.round(o.upMin * mult);
    const park = startClimb - 5;                          // 주차·준비 5분
    const leave = park - driveMin;
    return { leave, park, startClimb, summit };
  }

  // 휴대폰 캘린더에 넣는 알림 파일 (.ics)
  function icsAlarm(title, desc, y, m, d, mins) {
    const p = n => String(n).padStart(2, "0");
    const t = ((mins % 1440) + 1440) % 1440;
    const stamp = `${y}${p(m)}${p(d)}T${p(Math.floor(t / 60))}${p(t % 60)}00`;
    const esc = s => String(s).replace(/[\\;,]/g, c => "\\" + c).replace(/\n/g, "\\n");
    return [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//oreum-helper//KO", "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT", `UID:${stamp}-${Math.random().toString(36).slice(2)}@oreum-helper`,
      `DTSTART;TZID=Asia/Seoul:${stamp}`, `DTEND;TZID=Asia/Seoul:${stamp}`,
      `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(desc)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`, "TRIGGER:PT0M", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"
    ].join("\r\n");
  }

  // 교통수단별 길 찾기 안내
  function routeFor(o, move) {
    const q = s => encodeURIComponent(s);
    const kakao = s => `https://map.kakao.com/link/search/${q(s)}`;
    const naver = s => `https://map.naver.com/p/search/${q(s)}`;
    if (move === "bus") return {
      title: "정류장에서 입구까지", search: `${o.name} 정류장`,
      steps: ["지도 앱에서 오름 입구와 가장 가까운 정류장을 찾아요.", "정류장에서 입구까지는 걸어서 가요. 갓길이 좁은 길은 조심하세요.", "돌아오는 버스 시간은 지도 앱의 정류장 정보에서 미리 확인하세요."],
      links: [["카카오맵에서 정류장 찾기", kakao(`${o.name} 정류장`)], ["네이버 지도에서 정류장 찾기", naver(`${o.name} 정류장`)]]
    };
    if (move === "taxi") return {
      title: "택시 기사님께 보여 줄 곳", search: o.name, showCard: true,
      steps: ["아래 '기사님께 보여 주기'를 누르면 큰 글씨로 목적지가 나와요.", "내린 곳에서 입구 안내판을 따라 걸어가요.", "돌아갈 때는 택시가 잘 안 잡힐 수 있으니 미리 호출하거나 정류장을 알아 두세요."],
      links: [["카카오맵에서 입구 주차장 위치 보기", kakao(`${o.name} 주차장`)], ["네이버 지도에서 보기", naver(`${o.name} 주차장`)]]
    };
    return {
      title: "주차장에서 입구까지", search: `${o.name} 주차장`,
      steps: ["오름 이름이 아니라 '주차장'을 목적지로 길 안내를 시작해요.", "주차장에 도착하면 탐방로 입구 안내판을 찾아 걸어가요.", "주차장이 꽉 차 있으면 길가에 세우지 말고 근처 다른 주차장을 찾아요."],
      links: [["카카오맵으로 주차장 길 안내", kakao(`${o.name} 주차장`)], ["네이버 지도로 주차장 길 안내", naver(`${o.name} 주차장`)]]
    };
  }

  root.OreumLogic = { sunTimes, hhmm, describeHour, pickDay, keyHour, fit, rank, goalOf, limitReason, whyLine, VIEW_NAME, departure, icsAlarm, routeFor };
})(typeof window !== "undefined" ? window : globalThis);
