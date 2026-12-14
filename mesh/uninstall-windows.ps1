$ErrorActionPreference = 'Stop'
if (-not $env:LOCALAPPDATA) { throw 'LOCALAPPDATA is unavailable.' }
$key = 'HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.dm.private_mesh'
$target = Join-Path $env:LOCALAPPDATA 'DMPrivateMesh'
if (Test-Path $key) { Remove-Item -Path $key }
foreach ($name in @('dm-private-mesh-host.exe','com.dm.private_mesh.json')) {
  $file = Join-Path $target $name
  if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
}
Write-Host 'Monitor removed. VPN client and settings unchanged.'
