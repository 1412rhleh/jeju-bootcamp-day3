# 모다들엉 AI 추천 테스트 서버 (내 컴퓨터 안에서만 열려요)
# 실행: powershell -NoProfile -ExecutionPolicy Bypass -File ai-test\server.ps1
# 화면 -> POST /api/recommend -> queue\<id>.req.json 저장 -> 하위 에이전트가 <id>.res.json 작성 -> 검사 후 화면으로 돌려줘요.
param([int]$Port = 5630, [int]$TimeoutSec = 180)

$ErrorActionPreference = 'Stop'
$root  = Split-Path -Parent $PSScriptRoot
$queue = Join-Path $PSScriptRoot 'queue'
New-Item -ItemType Directory -Force $queue | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)

# 고를 수 있는 그림·옷 (modadreong.json 안에서만)
$data = [IO.File]::ReadAllText((Join-Path $root 'modadreong.json'), $utf8) | ConvertFrom-Json
$designIds = @($data.designs | ForEach-Object { $_.id })
$itemIds   = @($data.items   | ForEach-Object { $_.id })

function Send-Json($ctx, [int]$code, $obj) {
  $r = $ctx.Response
  $r.StatusCode = $code
  $r.ContentType = 'application/json; charset=utf-8'
  $r.Headers.Add('Access-Control-Allow-Origin', '*')
  $r.Headers.Add('Access-Control-Allow-Headers', 'content-type')
  $r.Headers.Add('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  $b = $utf8.GetBytes(($obj | ConvertTo-Json -Depth 6 -Compress))
  $r.ContentLength64 = $b.Length
  $r.OutputStream.Write($b, 0, $b.Length)
  $r.OutputStream.Close()
}

# 에이전트 답이 규칙에 맞는지 검사 (3개, 서로 다름, json 안의 그림·옷만, 글 비어 있지 않음)
function Test-Answer($res) {
  if (-not $res.picks -or @($res.picks).Count -ne 3) { return '추천이 3개가 아니에요' }
  $seen = @{}
  foreach ($p in @($res.picks)) {
    if ($designIds -notcontains $p.design) { return "modadreong.json에 없는 그림: $($p.design)" }
    if ($itemIds   -notcontains $p.item)   { return "modadreong.json에 없는 옷: $($p.item)" }
    $k = "$($p.design)-$($p.item)"
    if ($seen[$k]) { return "겹치는 추천: $k" }
    $seen[$k] = 1
    if (-not "$($p.reason)".Trim() -or -not "$($p.course)".Trim()) { return '이유나 코스 설명이 비어 있어요' }
  }
  return $null
}

$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://127.0.0.1:$Port/")
$l.Start()
Write-Host "AI 추천 테스트 서버 켜짐: http://127.0.0.1:$Port/  (queue: $queue)"

$pending = @{}
$task = $l.GetContextAsync()
while ($true) {
  if ($task.Wait(250)) {
    $ctx = $task.Result
    $task = $l.GetContextAsync()
    $path = $ctx.Request.Url.AbsolutePath
    $m = $ctx.Request.HttpMethod
    try {
      if ($m -eq 'OPTIONS') { Send-Json $ctx 200 @{} }
      elseif ($path -eq '/health') { Send-Json $ctx 200 @{ ok = $true; waiting = $pending.Count } }
      elseif ($path -eq '/api/recommend' -and $m -eq 'POST') {
        $sr = New-Object IO.StreamReader($ctx.Request.InputStream, $utf8)
        $body = $sr.ReadToEnd() | ConvertFrom-Json
        $id = [guid]::NewGuid().ToString('N').Substring(0, 8)
        $req = @{ id = $id; answers = $body.answers; month = $body.month; line = $body.line }
        [IO.File]::WriteAllText((Join-Path $queue "$id.req.json"), ($req | ConvertTo-Json -Depth 6), $utf8)
        $pending[$id] = @{ ctx = $ctx; t0 = Get-Date }
        Write-Host "[$id] 요청 받음 - 에이전트 답을 기다려요"
      }
      else { Send-Json $ctx 404 @{ ok = $false; error = 'not found' } }
    } catch { try { Send-Json $ctx 400 @{ ok = $false; error = $_.Exception.Message } } catch {} }
  }
  foreach ($id in @($pending.Keys)) {
    $e = $pending[$id]
    $resFile = Join-Path $queue "$id.res.json"
    try {
      if (Test-Path $resFile) {
        Start-Sleep -Milliseconds 150
        $res = [IO.File]::ReadAllText($resFile, $utf8) | ConvertFrom-Json
        $bad = Test-Answer $res
        if ($bad) { Write-Host "[$id] 답이 규칙에 안 맞음: $bad"; Send-Json $e.ctx 502 @{ ok = $false; error = $bad } }
        else {
          $picks = @($res.picks | ForEach-Object { @{ design = $_.design; item = $_.item; pid = "$($_.design)-$($_.item)"; reason = "$($_.reason)".Trim(); course = "$($_.course)".Trim() } })
          Send-Json $e.ctx 200 @{ ok = $true; source = 'agent'; picks = $picks }
          Write-Host "[$id] 답을 화면으로 보냈어요"
        }
        $pending.Remove($id)
      }
      elseif (((Get-Date) - $e.t0).TotalSeconds -gt $TimeoutSec) {
        Send-Json $e.ctx 504 @{ ok = $false; error = '에이전트가 시간 안에 답하지 않았어요' }
        Write-Host "[$id] 시간 초과"
        $pending.Remove($id)
      }
    } catch { try { Send-Json $e.ctx 500 @{ ok = $false; error = $_.Exception.Message } } catch {}; $pending.Remove($id) }
  }
}
