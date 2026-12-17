// 오름 자료 — 2일차 부트/oreum.json 을 바탕으로 앱에 필요한 값만 정리했다.
// 확인 필요: 표고(elevation)는 oreum.json 값 그대로다. 새별오름은 검색에서 519.3m 로 나와 510 과 다르다. 성산일출봉·용눈이·따라비는 수치를 못 찾았다. docs/사실확인.md 참고.
// lat/lon 은 날씨 예보를 받기 위한 '대략적인 정상 위치'다 (입구 좌표 아님).
// level·steep·upMin 은 oreum.json 의 걷는 시간과 길 설명에서 정한 값이다.
// views: 볼 수 있는 풍경 (sun 해 뜨고 지는 하늘, grass 억새·초원, crater 분화구, sea 바다) — oreum.json 의 이야기·계절 설명에서 정했다.
window.OREUMS = [
  {
    id: "sungsan", name: "성산일출봉", area: "제주 동쪽 끝",
    address: "제주특별자치도 서귀포시 성산읍 성산리",
    lat: 33.4589, lon: 126.9425, elevation: 182,
    walk: "왕복 50~60분", walkMin: 50, walkMax: 60, upMin: 30,
    path: "처음부터 끝까지 계단길", level: "보통", steep: false, stairs: true,
    sun: "sunrise", views: ["sun", "sea", "crater"],
    tip: { parents: "계단길이라 중간중간 쉬어 가세요. 힘드시면 중턱 전망대에서 돌아와도 좋아요.", kids: "계단이 계속 이어져요. 아이 걸음이면 정상까지 40분쯤 잡으세요." },
    notes: []
  },
  {
    id: "saebyeol", name: "새별오름", area: "제주 서쪽, 평화로 옆",
    address: "제주특별자치도 제주시 애월읍 봉성리",
    lat: 33.3660, lon: 126.3577, elevation: 510,
    walk: "왕복 30~40분", walkMin: 30, walkMax: 40, upMin: 20,
    path: "짧지만 경사가 가파름", level: "보통", steep: true, stairs: false,
    sun: "sunset", views: ["sun", "grass"],
    tip: { parents: "길은 짧지만 경사가 가팔라요. 무릎이 불편하시면 다른 오름을 권해요.", kids: "가파른 흙길이라 미끄러질 수 있어요. 손을 잡고 천천히 오르세요." },
    notes: []
  },
  {
    id: "darangshi", name: "다랑쉬오름", area: "제주 동쪽 중산간",
    address: "제주특별자치도 제주시 구좌읍 세화리",
    lat: 33.4777, lon: 126.8213, elevation: 382,
    walk: "왕복 60~90분 (분화구 둘레 포함)", walkMin: 60, walkMax: 90, upMin: 35,
    path: "정상까지 약 30~40분, 오르막이 길게 이어짐", level: "힘듦", steep: true, stairs: false,
    sun: "sunrise", views: ["sun", "crater"],
    tip: { parents: "오르막이 길고 가팔라요. 부모님과는 근처 용눈이오름을 권해요.", kids: "아이에게는 오르막이 길어요. 근처 용눈이오름이 더 편해요." },
    notes: []
  },
  {
    id: "yongnuni", name: "용눈이오름", area: "제주 동쪽, 다랑쉬오름 근처",
    address: "제주특별자치도 제주시 구좌읍 종달리",
    lat: 33.4597, lon: 126.8320, elevation: 248,
    walk: "왕복 40~60분 (분화구 둘레 포함)", walkMin: 40, walkMax: 60, upMin: 20,
    path: "완만한 길 (야자 매트 탐방로)", level: "쉬움", steep: false, stairs: false,
    sun: "sunrise", views: ["grass", "crater"],
    tip: { parents: "길이 완만해 부모님과 걷기 좋아요. 그늘이 거의 없으니 모자를 챙기세요.", kids: "완만한 길이라 아이와 걷기 좋아요. 바람이 세니 겉옷을 챙기세요." },
    notes: [
      "훼손된 자연을 되살리려고 한동안 출입을 막은 적이 있으니, 가기 전에 탐방 가능 여부를 확인하세요.",
      "정해진 탐방로(야자 매트 길)로만 걸어 주세요."
    ]
  },
  {
    id: "ttarabi", name: "따라비오름", area: "제주 남동쪽 중산간",
    address: "제주특별자치도 서귀포시 표선면 가시리",
    lat: 33.3600, lon: 126.7560, elevation: 342,
    walk: "정상까지 20~30분, 분화구 세 개를 돌면 약 1시간", walkMin: 20, walkMax: 60, upMin: 25,
    path: "정상까지 오르막, 분화구 둘레는 완만", level: "보통", steep: false, stairs: false,
    sun: "sunrise", views: ["grass", "crater"],
    tip: { parents: "정상까지만 다녀오면 왕복 50분쯤이에요. 분화구 둘레는 완만해요.", kids: "정상까지 20~30분이라 아이와 오르기 알맞아요." },
    notes: []
  }
];
