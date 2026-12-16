# 오름 앱 페르소나를 만들기 위한 '가상' 설문 (응답자 50명)
# 실제 사람의 응답이 아니라, 그룹을 나누고 숫자로 근거를 대는 연습용 데이터다.
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/oreum_persona_survey.ps1
# 결과: docs/오름설문_응답_가상50명.csv, 화면에 그룹별 집계 출력. 같은 Seed면 같은 결과.
param([int]$Seed = 20261216, [int]$Count = 50,
      [string]$OutCsv = (Join-Path $PSScriptRoot '..\docs\오름설문_응답_가상50명.csv'))
$ErrorActionPreference = 'Stop'
$rng = New-Object System.Random $Seed
function Pick([string[]]$labels, [double[]]$w) {
  $t = 0.0; foreach ($x in $w) { $t += $x }
  $r = $rng.NextDouble() * $t
  for ($i = 0; $i -lt $labels.Count; $i++) { $r -= $w[$i]; if ($r -le 0) { return $labels[$i] } }
  $labels[-1]
}
function Pick2([string[]]$labels, [double[]]$w) {   # 겹치지 않게 2개
  $a = Pick $labels $w
  $l2 = @(); $w2 = @()
  for ($i = 0; $i -lt $labels.Count; $i++) { if ($labels[$i] -ne $a) { $l2 += $labels[$i]; $w2 += $w[$i] } }
  @($a, (Pick $l2 $w2))
}

# ---------------- 설문 문항 ----------------
$Q_AGE   = '20대','30대','40대','50대','60대 이상'
$Q_JOB   = '회사원','학생','자영업','프리랜서','전업주부','은퇴'
$Q_WITH  = '혼자','친구·연인','아이와 가족','부모님 등 어른과'
$Q_EXP   = '이번이 처음','2~4곳','5곳 이상'
$Q_MOVE  = '렌터카','버스','택시'
$Q_WHY   = '풍경·사진','일출·일몰 보기','운동·트레킹','아이와 자연 체험','가볍게 산책'
$Q_TIME  = '해 뜨기 전','오전','오후','해 질 무렵'
$Q_PAIN  = '입구·주차장을 못 찾아 헤맴','출입 통제·휴식년인 줄 모르고 헛걸음','바람·안개로 올라가도 안 보임','길이 가파르고 미끄러운데 난이도를 몰랐음','화장실·쉴 곳이 없음','돌아가는 버스가 언제 올지 모름','일출·일몰 시간과 명당을 몰라 놓침'
$Q_WANT  = '실시간 출입 통제·휴식년 안내','정확한 입구·주차장 길 안내','난이도·걸리는 시간·계단 수','정상 바람·안개·일출 시각','가까운 버스 시간','화장실·편의시설 위치','사진 명당과 시간대 추천','다녀온 오름 기록(도장 깨기)'
$Q_WHEN  = '전날 밤 숙소에서','출발 직전','이동 중(차 안·정류장)','오름 입구에 도착해서','정상에서·내려와서'
$Q_OREUM = '성산일출봉','새별오름','다랑쉬오름','용눈이오름','따라비오름'

# 응답 경향을 만드는 숨은 유형(응답을 만들 때만 쓰고, 그룹은 아래에서 '응답'으로 다시 나눈다)
$types = 'family','elder','mania','bus','photo','light'
$typeW = 0.20, 0.10, 0.16, 0.18, 0.26, 0.10
$comments = @{
  family = '유모차는 어디까지 갈 수 있는지 알고 싶어요.','아이가 중간에 화장실 가고 싶다고 해서 내려왔어요.','계단이 몇 개인지 알면 아이랑 갈지 정할 수 있어요.'
  elder  = '부모님 무릎 때문에 경사가 완만한 곳을 찾느라 오래 걸렸어요.','쉴 벤치가 어디 있는지 알면 좋겠어요.'
  mania  = '휴식년 오름을 모르고 갔다가 입구에서 돌아왔어요.','다녀온 오름을 지도에 모으고 싶어요.','출입 통제 정보가 블로그마다 달라요.'
  bus    = '내려와서 버스를 40분 기다렸어요.','정류장에서 입구까지 걷는 길이 위험했어요.','막차 시간을 몰라서 택시를 불렀는데 안 잡혔어요.'
  photo  = '새벽에 올라갔는데 안개 때문에 아무것도 못 봤어요.','억새 사진 명당을 몰라서 사람 많은 곳에서만 찍었어요.','일몰 시간을 잘못 알아서 놓쳤어요.'
  light  = '입구가 두 군데라 반대편에 주차했어요.','어디가 덜 붐비는지 알고 싶어요.'
}

$rows = @()
for ($n = 1; $n -le $Count; $n++) {
  $t = Pick $types $typeW
  switch ($t) {
    'family' { $age = Pick $Q_AGE 0,0.55,0.40,0.05,0;   $job = Pick $Q_JOB 0.6,0,0.15,0.1,0.15,0;  $with = Pick $Q_WITH 0,0.05,0.9,0.05; $exp = Pick $Q_EXP 0.5,0.45,0.05; $move = Pick $Q_MOVE 0.92,0.03,0.05; $why = Pick $Q_WHY 0.15,0,0.05,0.65,0.15; $time = Pick $Q_TIME 0,0.7,0.3,0
               $pain = Pick $Q_PAIN 0.15,0.05,0.05,0.35,0.35,0,0.05; $want = Pick2 $Q_WANT 0.05,0.15,0.45,0.05,0,0.35,0.1,0.05; $when = Pick $Q_WHEN 0.5,0.2,0.1,0.15,0.05 }
    'elder'  { $age = Pick $Q_AGE 0.1,0.55,0.3,0.05,0;  $job = Pick $Q_JOB 0.7,0,0.15,0.15,0,0;   $with = Pick $Q_WITH 0,0.05,0.05,0.9;  $exp = Pick $Q_EXP 0.5,0.45,0.05; $move = Pick $Q_MOVE 0.85,0,0.15; $why = Pick $Q_WHY 0.3,0.05,0,0,0.65; $time = Pick $Q_TIME 0,0.6,0.4,0
               $pain = Pick $Q_PAIN 0.1,0.05,0.05,0.5,0.3,0,0; $want = Pick2 $Q_WANT 0.05,0.15,0.5,0.05,0,0.35,0.05,0; $when = Pick $Q_WHEN 0.55,0.2,0.1,0.15,0 }
    'mania'  { $age = Pick $Q_AGE 0.1,0.3,0.35,0.2,0.05; $job = Pick $Q_JOB 0.4,0,0.2,0.2,0,0.2;  $with = Pick $Q_WITH 0.5,0.4,0.05,0.05; $exp = Pick $Q_EXP 0,0.2,0.8; $move = Pick $Q_MOVE 0.85,0.15,0; $why = Pick $Q_WHY 0.15,0.1,0.65,0,0.1; $time = Pick $Q_TIME 0.2,0.6,0.2,0
               $pain = Pick $Q_PAIN 0.1,0.6,0.15,0.05,0,0.05,0.05; $want = Pick2 $Q_WANT 0.6,0.1,0.05,0.15,0,0,0,0.5; $when = Pick $Q_WHEN 0.5,0.3,0.1,0.1,0 }
    'bus'    { $age = Pick $Q_AGE 0.65,0.2,0.05,0.05,0.05; $job = Pick $Q_JOB 0.3,0.45,0,0.2,0,0.05; $with = Pick $Q_WITH 0.7,0.25,0,0.05; $exp = Pick $Q_EXP 0.5,0.4,0.1; $move = Pick $Q_MOVE 0.02,0.95,0.03; $why = Pick $Q_WHY 0.35,0.1,0.2,0,0.35; $time = Pick $Q_TIME 0,0.5,0.5,0
               $pain = Pick $Q_PAIN 0.15,0.1,0.05,0.05,0.05,0.6,0; $want = Pick2 $Q_WANT 0.1,0.25,0.05,0,0.7,0.1,0.05,0.05; $when = Pick $Q_WHEN 0.15,0.15,0.4,0.05,0.25 }
    'photo'  { $age = Pick $Q_AGE 0.65,0.3,0.05,0,0;    $job = Pick $Q_JOB 0.5,0.2,0.05,0.25,0,0; $with = Pick $Q_WITH 0.15,0.8,0.05,0;  $exp = Pick $Q_EXP 0.45,0.45,0.1; $move = Pick $Q_MOVE 0.85,0.1,0.05; $why = Pick $Q_WHY 0.5,0.45,0,0,0.05; $time = Pick $Q_TIME 0.4,0.1,0.1,0.4
               $pain = Pick $Q_PAIN 0.1,0.05,0.45,0.05,0,0,0.35; $want = Pick2 $Q_WANT 0.05,0.1,0,0.6,0,0,0.6,0.05; $when = Pick $Q_WHEN 0.55,0.25,0.15,0.05,0 }
    'light'  { $age = Pick $Q_AGE 0.3,0.4,0.2,0.1,0;    $job = Pick $Q_JOB 0.6,0.1,0.1,0.1,0.1,0; $with = Pick $Q_WITH 0.1,0.8,0.05,0.05; $exp = Pick $Q_EXP 0.7,0.3,0;  $move = Pick $Q_MOVE 0.85,0.05,0.1; $why = Pick $Q_WHY 0.3,0.05,0,0,0.65; $time = Pick $Q_TIME 0,0.4,0.6,0
               $pain = Pick $Q_PAIN 0.6,0.1,0.1,0.05,0.1,0,0.05; $want = Pick2 $Q_WANT 0.1,0.6,0.1,0.05,0,0.1,0.1,0; $when = Pick $Q_WHEN 0.1,0.2,0.6,0.1,0 }
  }
  $oreum = Pick $Q_OREUM 0.25,0.25,0.18,0.12,0.2
  $cmt = if ($rng.NextDouble() -lt 0.55) { $c = $comments[$t]; $c[$rng.Next($c.Count)] } else { '' }
  $rows += [pscustomobject][ordered]@{
    '응답번호' = 'P{0:00}' -f $n; '1. 나이대' = $age; '2. 직업' = $job; '3. 동행' = $with; '4. 오름 경험' = $exp
    '5. 이동 수단' = $move; '6. 오름에 가는 이유' = $why; '7. 주로 오르는 시간' = $time; '8. 최근 다녀온 오름' = $oreum
    '9. 가장 불편했던 순간' = $pain; '10. 앱에 바라는 기능 ①' = $want[0]; '10. 앱에 바라는 기능 ②' = $want[1]
    '11. 앱을 열 것 같은 때' = $when; '12. 자유 의견' = $cmt
  }
}

# ---------------- 응답으로 그룹 나누기 (위에서부터 먼저 맞는 그룹) ----------------
function Get-Group($r) {
  if ($r.'3. 동행' -eq '아이와 가족') { return 'A 아이와 함께 오르는 가족' }
  if ($r.'3. 동행' -eq '부모님 등 어른과') { return 'B 부모님을 모시고 오르는 자녀' }
  if ($r.'4. 오름 경험' -eq '5곳 이상') { return 'C 오름을 모으는 마니아' }
  if ($r.'5. 이동 수단' -eq '버스') { return 'D 버스로 다니는 뚜벅이' }
  if ($r.'6. 오름에 가는 이유' -in '풍경·사진','일출·일몰 보기') { return 'E 풍경·일출을 찍으러 온 여행자' }
  return 'F 가볍게 들르는 여행자'
}
foreach ($r in $rows) { $r | Add-Member -NotePropertyName '그룹' -NotePropertyValue (Get-Group $r) }
$rows | Export-Csv -LiteralPath ([IO.Path]::GetFullPath($OutCsv)) -NoTypeInformation -Encoding UTF8

function Top($list, [int]$k = 2) {
  $g = @($list | Where-Object { $_ } | Group-Object | Sort-Object @{e='Count';d=$true}, Name | Select-Object -First $k)
  ($g | ForEach-Object { "$($_.Name) $($_.Count)" }) -join ' / '
}
"전체 $($rows.Count)명"
"  불편 전체: " + (Top ($rows.'9. 가장 불편했던 순간') 7)
"  기능 전체(2개씩): " + (Top ($rows.'10. 앱에 바라는 기능 ①' + $rows.'10. 앱에 바라는 기능 ②') 8)
"  때 전체: " + (Top ($rows.'11. 앱을 열 것 같은 때') 5)
foreach ($g in ($rows | Group-Object 그룹 | Sort-Object Name)) {
  $s = @($g.Group); $gn = $s.Count
  ""
  "### $($g.Name)  $($gn)명 ($([math]::Round($gn / $rows.Count * 100))%)"
  foreach ($c in '1. 나이대','2. 직업','3. 동행','4. 오름 경험','5. 이동 수단','6. 오름에 가는 이유','7. 주로 오르는 시간','8. 최근 다녀온 오름','9. 가장 불편했던 순간','11. 앱을 열 것 같은 때') {
    "  $c : " + (Top ($s.$c) 3)
  }
  "  10. 기능(①+②) : " + (Top ($s.'10. 앱에 바라는 기능 ①' + $s.'10. 앱에 바라는 기능 ②') 3)
  "  12. 의견 : " + ((@($s.'12. 자유 의견' | Where-Object { $_ }) | Group-Object | ForEach-Object { "$($_.Name)×$($_.Count)" }) -join ' | ')
}
