# Run only in a disposable Windows user profile.
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Windows required.' }
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Run as a regular user, not as Administrator.'
}
$key = 'HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.dm.private_mesh'
if (Test-Path -LiteralPath $key) { throw 'Existing native host registration; use a disposable profile.' }
foreach ($tool in @('go', 'node', 'python', 'openssl')) {
    $null = Get-Command $tool -CommandType Application -ErrorAction Stop
}
$source = Split-Path -Parent $PSScriptRoot
$oldToolchain = $env:GOTOOLCHAIN
$oldBytecode = $env:PYTHONDONTWRITEBYTECODE
try {
    $env:GOTOOLCHAIN = 'local'
    $env:PYTHONDONTWRITEBYTECODE = '1'
    Push-Location (Join-Path $source 'host')
    try {
        & go test -count=1 -v ./...
        if ($LASTEXITCODE -ne 0) { throw 'Go tests failed.' }
        & go vet ./...
        if ($LASTEXITCODE -ne 0) { throw 'Go vet failed.' }
    } finally { Pop-Location }
    Push-Location $source
    try {
        & node --test tests/status.test.mjs
        if ($LASTEXITCODE -ne 0) { throw 'JavaScript tests failed.' }
        & python -m unittest discover -s tests -p 'test_*.py' -v
        if ($LASTEXITCODE -ne 0) { throw 'Python tests failed.' }
    } finally { Pop-Location }
    & (Join-Path $PSScriptRoot 'install-windows-smoke.ps1')
    Write-Host 'PASS Windows regression groups. Real browser, ACL review, signed release and live VPN tunnel NOT TESTED.'
} finally {
    $env:GOTOOLCHAIN = $oldToolchain
    $env:PYTHONDONTWRITEBYTECODE = $oldBytecode
}
