$ErrorActionPreference = 'Stop'
if (-not $env:LOCALAPPDATA) { throw 'LOCALAPPDATA is unavailable.' }
$key = 'HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.dm.private_mesh'
$target = Join-Path $env:LOCALAPPDATA 'DMPrivateMesh'
. (Join-Path $PSScriptRoot 'check-install-windows.ps1')
Assert-MeshInstallPaths -Root $env:LOCALAPPDATA -Target $target -Exe (Join-Path $target 'dm-private-mesh-host.exe') -Manifest (Join-Path $target 'com.dm.private_mesh.json') -Key $key
if (Test-Path -LiteralPath $key) { Remove-Item -LiteralPath $key }
foreach ($name in @('dm-private-mesh-host.exe','com.dm.private_mesh.json')) {
  $file = Join-Path $target $name
  if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
}
Write-Host 'Monitor removed. VPN client and settings unchanged.'
