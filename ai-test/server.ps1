# 모다들엉 AI 추천 테스트 서버 (내 컴퓨터 안에서만 열려요)
# 실행: powershell -NoProfile -ExecutionPolicy Bypass -File ai-test\server.ps1
# 화면 -> POST /api/recommend -> queue\<id>.req.json 저장 -> 하위 에이전트가 <id>.res.json 작성 -> 검사 후 화면으로 돌려줘요.
param([int]$Port = 5630, [int]$TimeoutSec = 60, [double]$IdleMin = 6)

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

## ───────── 가입·로그인 (아이디와 비밀번호만 받아요) ─────────
# 가입자와 기록은 ai-test\data\ 안의 JSON 파일에만 저장해요. 이 폴더는 .gitignore 라서 GitHub에 올라가지 않아요.
# 비밀번호는 저장하지 않아요. 사람마다 다른 소금값(salt)을 섞어 PBKDF2 해시로 바꿔 저장하고, 되돌릴 수 없어요.
$dataDir   = Join-Path $PSScriptRoot 'data'
New-Item -ItemType Directory -Force $dataDir | Out-Null
$usersFile = Join-Path $dataDir 'users.json'
$recFile   = Join-Path $dataDir 'records.json'
$sessions  = @{}      # 로그인표(token) -> @{ id; exp }  (서버를 끄면 사라져요)
$fails     = @{}      # 아이디 -> 최근 로그인 실패 시각들
$Iter      = 150000
$rng       = New-Object Security.Cryptography.RNGCryptoServiceProvider
$HashAlg   = 'SHA256'
try { $null = New-Object Security.Cryptography.Rfc2898DeriveBytes('x', [byte[]](1..16), 10, [Security.Cryptography.HashAlgorithmName]::SHA256) } catch { $HashAlg = 'SHA1' }

function Read-JsonFile($path) { if (Test-Path $path) { try { return [IO.File]::ReadAllText($path, $utf8) | ConvertFrom-Json } catch {} } return $null }
function Write-JsonFile($path, $obj) { $tmp = "$path.tmp"; [IO.File]::WriteAllText($tmp, ($obj | ConvertTo-Json -Depth 10), $utf8); Move-Item $tmp $path -Force }
function Get-Users { $d = Read-JsonFile $usersFile; if ($d -and $d.users) { return @($d.users) } return @() }
function Get-Pbkdf2([string]$pw, [byte[]]$salt, [int]$iter, [string]$alg) {
  if ($alg -eq 'SHA256') { $k = New-Object Security.Cryptography.Rfc2898DeriveBytes($pw, $salt, $iter, [Security.Cryptography.HashAlgorithmName]::SHA256) }
  else { $k = New-Object Security.Cryptography.Rfc2898DeriveBytes($pw, $salt, $iter) }
  try { return $k.GetBytes(32) } finally { $k.Dispose() }
}
function Test-Same([byte[]]$a, [byte[]]$b) { if ($a.Length -ne $b.Length) { return $false }; $d = 0; for ($i = 0; $i -lt $a.Length; $i++) { $d = $d -bor ($a[$i] -bxor $b[$i]) }; return ($d -eq 0) }
function New-Token { $b = New-Object byte[] 32; $rng.GetBytes($b); return (($b | ForEach-Object { $_.ToString('x2') }) -join '') }
function Read-Body($ctx) {
  if ($ctx.Request.ContentLength64 -gt 300000) { throw '내용이 너무 커요' }
  $sr = New-Object IO.StreamReader($ctx.Request.InputStream, $utf8)
  return ($sr.ReadToEnd() | ConvertFrom-Json)
}
function Get-AuthId($ctx) {
  $h = "$($ctx.Request.Headers['Authorization'])"
  if ($h -notmatch '^Bearer ([0-9a-f]{64})$') { return $null }
  $s = $sessions[$Matches[1]]; $now = Get-Date
  # 12시간이 지났거나, 마지막으로 쓴 지 $IdleMin 분이 넘으면 로그인 표를 버려요 (화면은 5분에 로그아웃하고, 서버는 6분 뒤에도 막는 이중 안전장치)
  if (-not $s -or $s.exp -lt $now -or ($now - $s.last).TotalMinutes -gt $IdleMin) { if ($s) { $sessions.Remove($Matches[1]) }; return $null }
  $s.last = $now
  return $s.id
}
function Get-Records($id) {
  $d = Read-JsonFile $recFile
  if ($d -and $d.PSObject.Properties[$id]) { return $d.PSObject.Properties[$id].Value.data }
  return @{}
}
function Set-Records($id, $data) {
  $d = Read-JsonFile $recFile; $h = [ordered]@{}
  if ($d) { foreach ($p in $d.PSObject.Properties) { $h[$p.Name] = $p.Value } }
  $h[$id] = @{ updated = (Get-Date).ToString('s'); data = $data }
  Write-JsonFile $recFile $h
}
function Clean-Records($b) {   # 알려진 칸만 남기고 크기를 줄여요
  $cart = [object[]]@(); if ($b.cart) { $cart = [object[]]@($b.cart) }
  $orders = [object[]]@(); if ($b.orders) { $orders = [object[]]@($b.orders) }
  $draft = New-Object psobject; if ($b.draft) { $draft = $b.draft }
  return @{ line = "$($b.line)"; design = "$($b.design)"; cart = $cart; orders = $orders; draft = $draft }
}
function Start-Session($id) { $t = New-Token; $sessions[$t] = @{ id = $id; exp = (Get-Date).AddHours(12); last = (Get-Date) }; return $t }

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
      elseif ($path -eq '/api/signup' -and $m -eq 'POST') {
        $b = Read-Body $ctx; $uid = "$($b.id)".Trim().ToLower(); $pw = "$($b.pw)"
        if ($uid -notmatch '^[a-z0-9_]{4,20}$') { Send-Json $ctx 400 @{ ok = $false; error = '아이디는 영어 소문자, 숫자, _ 로 4~20자예요.' } }
        elseif ($pw.Length -lt 8 -or $pw.Length -gt 64) { Send-Json $ctx 400 @{ ok = $false; error = '비밀번호는 8자 이상 64자 이하예요.' } }
        elseif (@(Get-Users | Where-Object { $_.id -eq $uid }).Count -gt 0) { Send-Json $ctx 409 @{ ok = $false; error = '이미 있는 아이디예요.' } }
        else {
          $salt = New-Object byte[] 16; $rng.GetBytes($salt)
          $hash = Get-Pbkdf2 $pw $salt $Iter $HashAlg
          $u = [pscustomobject]@{ id = $uid; alg = "PBKDF2-$HashAlg"; iter = $Iter; salt = [Convert]::ToBase64String($salt); hash = [Convert]::ToBase64String($hash); created = (Get-Date).ToString('s'); lastLogin = (Get-Date).ToString('s') }
          Write-JsonFile $usersFile @{ users = @(@(Get-Users) + $u) }
          Send-Json $ctx 200 @{ ok = $true; id = $uid; token = (Start-Session $uid); records = @{} }
          Write-Host "[가입] $uid"
        }
      }
      elseif ($path -eq '/api/login' -and $m -eq 'POST') {
        $b = Read-Body $ctx; $uid = "$($b.id)".Trim().ToLower(); $pw = "$($b.pw)"
        $recent = @($fails[$uid] | Where-Object { $_ -gt (Get-Date).AddMinutes(-5) })
        if ($recent.Count -ge 5) { Send-Json $ctx 429 @{ ok = $false; error = '잠시 뒤에 다시 해 주세요. (5분 안에 5번 틀렸어요)' } }
        else {
          $u = @(Get-Users | Where-Object { $_.id -eq $uid }) | Select-Object -First 1
          $salt = if ($u) { [Convert]::FromBase64String($u.salt) } else { New-Object byte[] 16 }
          $got = Get-Pbkdf2 $pw $salt $(if ($u) { [int]$u.iter } else { $Iter }) $(if ($u) { "$($u.alg)".Replace('PBKDF2-', '') } else { $HashAlg })
          if ($u -and (Test-Same $got ([Convert]::FromBase64String($u.hash)))) {
            $fails.Remove($uid)
            $all = @(Get-Users); foreach ($x in $all) { if ($x.id -eq $uid) { $x.lastLogin = (Get-Date).ToString('s') } }
            Write-JsonFile $usersFile @{ users = $all }
            Send-Json $ctx 200 @{ ok = $true; id = $uid; token = (Start-Session $uid); records = (Get-Records $uid) }
            Write-Host "[로그인] $uid"
          } else {
            $fails[$uid] = @($recent + (Get-Date))
            Send-Json $ctx 401 @{ ok = $false; error = '아이디나 비밀번호가 맞지 않아요.' }
          }
        }
      }
      elseif ($path -eq '/api/logout' -and $m -eq 'POST') {
        $h = "$($ctx.Request.Headers['Authorization'])"; if ($h -match '^Bearer ([0-9a-f]{64})$') { $sessions.Remove($Matches[1]) }
        Send-Json $ctx 200 @{ ok = $true }
      }
      elseif ($path -eq '/api/ping' -and $m -eq 'POST') {   # 화면을 쓰고 있다는 신호 (로그인 표를 이어 가요)
        if (Get-AuthId $ctx) { Send-Json $ctx 200 @{ ok = $true } } else { Send-Json $ctx 401 @{ ok = $false; error = 'expired' } }
      }
      elseif ($path -eq '/api/records' -and ($m -eq 'GET' -or $m -eq 'PUT')) {
        $uid = Get-AuthId $ctx
        if (-not $uid) { Send-Json $ctx 401 @{ ok = $false; error = '로그인이 필요해요.' } }
        elseif ($m -eq 'GET') { Send-Json $ctx 200 @{ ok = $true; records = (Get-Records $uid) } }
        else { Set-Records $uid (Clean-Records (Read-Body $ctx)); Send-Json $ctx 200 @{ ok = $true } }
      }
      else { Send-Json $ctx 404 @{ ok = $false; error = 'not found' } }
    } catch {
      Write-Host "[오류] $path $($_.Exception.Message)"
      $safe = if ($path -like '/api/signup' -or $path -like '/api/login' -or $path -like '/api/records') { '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요.' } else { $_.Exception.Message }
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
