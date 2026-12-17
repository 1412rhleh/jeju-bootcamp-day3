# app 폴더의 파일을 http://127.0.0.1:<Port>/ 로 보여 주는 간단한 개발 서버
# 사용: powershell -NoProfile -ExecutionPolicy Bypass -File scripts/serve-app.ps1 -Port 5600
# 주소 / 로 들어오면 index.html을 보여 준다. 끝내려면 Ctrl+C.
# 모다들엉 주문 앱: -Folder order-app -Port 5610
# 오름 도우미 앱: -Folder app -Port 5600
param(
    [int]$Port = 5600,
    [string]$Folder = 'order-app'
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\$Folder")).Path
$defaultPage = 'index.html'

$types = @{
    '.html' = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'text/javascript; charset=utf-8'
    '.webmanifest' = 'application/manifest+json; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.md'   = 'text/markdown; charset=utf-8'
    '.txt'  = 'text/plain; charset=utf-8'
    '.gs'   = 'text/plain; charset=utf-8'
    '.svg'  = 'image/svg+xml'
    '.png'  = 'image/png'
    '.jpg'  = 'image/jpeg'
    '.ico'  = 'image/x-icon'
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
$listener.Start()
Write-Host "Serving $root at http://127.0.0.1:$Port/ (Ctrl+C to stop)"

function Send-Text($res, [int]$code, [string]$text) {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
    $res.StatusCode = $code
    $res.ContentType = 'text/plain; charset=utf-8'
    $res.ContentLength64 = $bytes.Length
    if ($req.HttpMethod -ne 'HEAD') {
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
    }
}

try {
    while ($listener.IsListening) {
        $ctx = $listener.GetContext()
        $req = $ctx.Request
        $res = $ctx.Response
        try {
            $rel = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath).TrimStart('/')
            if ($rel -eq '') { $rel = $defaultPage }
            $full = [System.IO.Path]::GetFullPath((Join-Path $root $rel))

            # 폴더 밖이나 .git 안의 파일은 보여 주지 않는다
            $inside = $full.StartsWith($root + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)
            $inGit = $full -match '[\\/]\.git([\\/]|$)'
            if (-not $inside -or $inGit) {
                Send-Text $res 403 'Forbidden'
            }
            elseif (Test-Path -LiteralPath $full -PathType Leaf) {
                $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
                $res.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
                $res.Headers['Cache-Control'] = 'no-store'
                $bytes = [System.IO.File]::ReadAllBytes($full)
                $res.ContentLength64 = $bytes.Length
                if ($req.HttpMethod -ne 'HEAD') {
                    $res.OutputStream.Write($bytes, 0, $bytes.Length)
                }
            }
            else {
                Send-Text $res 404 "Not found: $rel"
            }
            Write-Host ("{0} {1} -> {2}" -f $req.HttpMethod, $req.Url.AbsolutePath, $res.StatusCode)
        }
        catch {
            Write-Host ("Error on {0} {1}: {2}" -f $req.HttpMethod, $req.Url.AbsolutePath, $_)
            try { Send-Text $res 500 'Server error' } catch {}
        }
        finally {
            $res.Close()
        }
    }
}
finally {
    $listener.Stop()
}
