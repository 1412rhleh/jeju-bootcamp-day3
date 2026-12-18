# 모다들엉 AI 추천·도우미 테스트 서버 (내 컴퓨터 안에서만 열려요). 가입·로그인·기록 저장은 Supabase가 맡아서 여기엔 없어요.
# 실행: powershell -NoProfile -ExecutionPolicy Bypass -File ai-test\server.ps1
# 화면 -> POST /api/recommend -> queue\<id>.req.json 저장 -> 하위 에이전트가 <id>.res.json 작성 -> 검사 후 화면으로 돌려줘요.
param([int]$Port = 5630, [int]$TimeoutSec = 60)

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
  $r.Headers.Add('Access-Control-Allow-Headers', 'content-type, authorization')
  $r.Headers.Add('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS')
  $b = $utf8.GetBytes(($obj | ConvertTo-Json -Depth 10 -Compress))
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

function Read-Body($ctx) {
  if ($ctx.Request.ContentLength64 -gt 300000) { throw '내용이 너무 커요' }
  $sr = New-Object IO.StreamReader($ctx.Request.InputStream, $utf8)
  return ($sr.ReadToEnd() | ConvertFrom-Json)
}

# 에이전트가 살아 있는지: 에이전트가 queue\agent.alive 파일을 계속 갱신해요. 120초 넘게 안 바뀌면 "없다"고 봐요.
$AgentTtl = 120
function Test-Agent {
  $f = Join-Path $queue 'agent.alive'
  return ((Test-Path $f) -and ((Get-Item $f).LastWriteTime -gt (Get-Date).AddSeconds(-$AgentTtl)))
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
      elseif ($path -eq '/health') { Send-Json $ctx 200 @{ ok = $true; waiting = $pending.Count; agent = (Test-Agent) } }
      elseif ($path -eq '/api/recommend' -and $m -eq 'POST' -and -not (Test-Agent)) { Send-Json $ctx 503 @{ ok = $false; error = 'agent-offline' }; Write-Host '[추천] 에이전트가 없어서 바로 실패로 돌려보냈어요' }
      elseif ($path -eq '/api/recommend' -and $m -eq 'POST') {
        $sr = New-Object IO.StreamReader($ctx.Request.InputStream, $utf8)
        $body = $sr.ReadToEnd() | ConvertFrom-Json
        $id = [guid]::NewGuid().ToString('N').Substring(0, 8)
        $req = @{ id = $id; type = 'recommend'; answers = $body.answers; month = $body.month; line = $body.line }
        [IO.File]::WriteAllText((Join-Path $queue "$id.req.json"), ($req | ConvertTo-Json -Depth 6), $utf8)
        $pending[$id] = @{ ctx = $ctx; t0 = Get-Date; kind = 'recommend' }
        Write-Host "[$id] 요청 받음 - 에이전트 답을 기다려요"
      }
      elseif ($path -eq '/api/chat' -and $m -eq 'POST' -and -not (Test-Agent)) { Send-Json $ctx 503 @{ ok = $false; error = 'agent-offline' }; Write-Host '[챗봇] 에이전트가 없어서 바로 실패로 돌려보냈어요' }
      elseif ($path -eq '/api/chat' -and $m -eq 'POST') {
        $sr = New-Object IO.StreamReader($ctx.Request.InputStream, $utf8)
        $body = $sr.ReadToEnd() | ConvertFrom-Json
        $q = "$($body.question)".Trim()
        if (-not $q -or $q.Length -gt 300) { Send-Json $ctx 400 @{ ok = $false; error = '질문은 1~300자로 적어 주세요' } }
        else {
          $id = [guid]::NewGuid().ToString('N').Substring(0, 8)
          $hist = @($body.history | Where-Object { $_ } | Select-Object -Last 6 | ForEach-Object { @{ role = "$($_.role)"; text = "$($_.text)" } })
          $req = @{ id = $id; type = 'chat'; question = $q; history = $hist }
          [IO.File]::WriteAllText((Join-Path $queue "$id.req.json"), ($req | ConvertTo-Json -Depth 6), $utf8)
          $pending[$id] = @{ ctx = $ctx; t0 = Get-Date; kind = 'chat' }
          Write-Host "[$id] 질문 받음 - 챗봇 에이전트 답을 기다려요"
        }
      }
      else { Send-Json $ctx 404 @{ ok = $false; error = 'not found' } }
    } catch {
      Write-Host "[오류] $path $($_.Exception.Message)"
      $safe = $_.Exception.Message
      try { Send-Json $ctx 400 @{ ok = $false; error = $safe } } catch {}
    }
  }
  foreach ($id in @($pending.Keys)) {
    $e = $pending[$id]
    $resFile = Join-Path $queue "$id.res.json"
    try {
      if (Test-Path $resFile) {
        Start-Sleep -Milliseconds 150
        $res = [IO.File]::ReadAllText($resFile, $utf8) | ConvertFrom-Json
        if ($e.kind -eq 'chat') {
          $ans = "$($res.answer)".Trim()
          if (-not $ans -or $ans.Length -gt 600) { Write-Host "[$id] 챗봇 답이 규칙에 안 맞음"; Send-Json $e.ctx 502 @{ ok = $false; error = '답이 비었거나 너무 길어요' } }
          else {
            # 옷을 제안하는 답이면 카드용 값(옷 번호·치수·이유)도 검사해서 같이 보내요
            $cards = @(); $bad = $null
            foreach ($p in @($res.picks)) {
              if (-not $p) { continue }
              if ($designIds -notcontains $p.design) { $bad = "modadreong.json에 없는 디자인: $($p.design)"; break }
              if ($itemIds   -notcontains $p.item)   { $bad = "modadreong.json에 없는 옷: $($p.item)"; break }
              if (-not "$($p.reason)".Trim()) { $bad = '카드 추천 이유가 비어 있어요'; break }
              $sz = "$($p.size)".Trim().ToUpper(); if (@($data.sizes) -notcontains $sz) { $sz = '' }
              $cards += @{ design = $p.design; item = $p.item; size = $sz; reason = "$($p.reason)".Trim() }
            }
            if ($bad) { Write-Host "[$id] 카드가 규칙에 안 맞음: $bad"; Send-Json $e.ctx 502 @{ ok = $false; error = $bad } }
            elseif ($cards.Count -gt 3) { Send-Json $e.ctx 502 @{ ok = $false; error = '카드는 3개까지예요' } }
            else { Send-Json $e.ctx 200 @{ ok = $true; source = 'agent'; answer = $ans; summary = "$($res.summary)".Trim(); cards = $cards }; Write-Host "[$id] 챗봇 답을 화면으로 보냈어요 (카드 $($cards.Count)개)" }
          }
          $pending.Remove($id); continue
        }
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
