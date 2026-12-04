# เซิร์ฟเวอร์หน้าเว็บ ใบสั่งงานผลิต PSF (ใช้ PowerShell ที่มีใน Windows อยู่แล้ว)
# แจกไฟล์ในโฟลเดอร์ app ให้ทุกเครื่องในวง LAN — ข้อมูลยังอยู่ที่ Supabase
param([int]$Port = 8080)
$root = Join-Path $PSScriptRoot 'app'
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.svg'='image/svg+xml'; '.png'='image/png'; '.ico'='image/x-icon'; '.css'='text/css; charset=utf-8' }
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://+:$Port/")
try { $l.Start() } catch { Write-Host "เปิดพอร์ต $Port ไม่ได้ — รันไฟล์ 'ตั้งค่าครั้งแรก (Admin).bat' ก่อน" -ForegroundColor Red; Read-Host 'กด Enter เพื่อปิด'; exit 1 }
$ips = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254*' }).IPAddress
Write-Host "ใบสั่งงานผลิต PSF พร้อมใช้ — เปิดจากเครื่องอื่นที่:" -ForegroundColor Green
$ips | ForEach-Object { Write-Host "   http://$($_):$Port/" -ForegroundColor Cyan }
Write-Host "(ปิดหน้าต่างนี้ = ปิดเว็บ)"
while ($l.IsListening) {
  try {
    $c = $l.GetContext()
    $p = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
    if ($p -eq '') { $p = 'index.html' }
    $f = [IO.Path]::GetFullPath((Join-Path $root $p))
    if (-not $f.StartsWith($root) -or -not (Test-Path $f -PathType Leaf)) { $c.Response.StatusCode = 404; $b = [Text.Encoding]::UTF8.GetBytes('ไม่พบหน้า') }
    else { $b = [IO.File]::ReadAllBytes($f); $e = [IO.Path]::GetExtension($f).ToLower(); $c.Response.ContentType = $(if ($types[$e]) { $types[$e] } else { 'application/octet-stream' }); $c.Response.Headers.Add('Cache-Control', 'no-cache') }
    $c.Response.OutputStream.Write($b, 0, $b.Length); $c.Response.Close()
  } catch { }
}
