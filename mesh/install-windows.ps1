param(
  [Parameter(Mandatory=$true)]
  [ValidateScript({ if ($_ -cnotmatch '\A[a-p]{32}\z') { throw 'Invalid Chrome extension ID.' }; $true })]
  [string]$ExtensionId
)
$ErrorActionPreference = 'Stop'
if (-not $env:LOCALAPPDATA) { throw 'LOCALAPPDATA is unavailable.' }
$null = Get-Command go -ErrorAction Stop
$target = Join-Path $env:LOCALAPPDATA 'DMPrivateMesh'
$exe = Join-Path $target 'dm-private-mesh-host.exe'
$manifest = Join-Path $target 'com.dm.private_mesh.json'
$key = 'HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.dm.private_mesh'
. (Join-Path $PSScriptRoot 'check-install-windows.ps1')
Assert-MeshInstallPaths -Root $env:LOCALAPPDATA -Target $target -Exe $exe -Manifest $manifest -Key $key
$null = New-Item -ItemType Directory -Path $target -Force
$stage = Join-Path $target ([Guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $stage
$oldToolchain = $env:GOTOOLCHAIN
try {
  $env:GOTOOLCHAIN = 'local'
  Push-Location (Join-Path $PSScriptRoot 'host')
  try {
    & go test ./...
    if ($LASTEXITCODE -ne 0) { throw 'Native host tests failed.' }
    & go build -trimpath -o (Join-Path $stage 'dm-private-mesh-host.exe') .
    if ($LASTEXITCODE -ne 0) { throw 'Native host build failed.' }
  } finally { Pop-Location }
  $payload = @{
    name = 'com.dm.private_mesh'
    description = 'Read-only private mesh monitor'
    path = $exe
    type = 'stdio'
    allowed_origins = @("chrome-extension://$ExtensionId/")
  } | ConvertTo-Json -Depth 4
  $tempManifest = Join-Path $stage 'manifest.json'
  [IO.File]::WriteAllText($tempManifest, $payload, (New-Object System.Text.UTF8Encoding($false)))
  Assert-MeshInstallPaths -Root $env:LOCALAPPDATA -Target $target -Exe $exe -Manifest $manifest -Key $key
  Move-Item -LiteralPath (Join-Path $stage 'dm-private-mesh-host.exe') -Destination $exe -Force
  Move-Item -LiteralPath $tempManifest -Destination $manifest -Force
  if (-not (Test-Path -LiteralPath $key)) { $null = New-Item -Path $key -Force }
  Set-Item -LiteralPath $key -Value $manifest
  Write-Host 'Monitor installed. No VPN settings were changed.'
} finally {
  $env:GOTOOLCHAIN = $oldToolchain
  Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
}
