# Run in a disposable Windows user profile, never in an active installation.
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Windows required.' }
$key = 'HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.dm.private_mesh'
if (Test-Path $key) { throw 'Existing native host registration; use a disposable Windows profile.' }
$source = Split-Path -Parent $PSScriptRoot
$old = $env:LOCALAPPDATA
$root = Join-Path ([IO.Path]::GetTempPath()) ("dm mesh smoke " + [Guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $root
$env:LOCALAPPDATA = $root
$target = Join-Path $root 'DMPrivateMesh'
$exe = Join-Path $target 'dm-private-mesh-host.exe'
$manifest = Join-Path $target 'com.dm.private_mesh.json'
$install = Join-Path $source 'install-windows.ps1'
$uninstall = Join-Path $source 'uninstall-windows.ps1'
function Assert-Condition([bool]$Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
}
function Assert-Registration([string]$Id) {
    Assert-Condition (Test-Path -LiteralPath $exe -PathType Leaf) 'Missing executable'
    Assert-Condition (Test-Path -LiteralPath $manifest -PathType Leaf) 'Missing manifest'
    $registered = (Get-Item -Path $key).GetValue('')
    Assert-Condition ($registered -ceq $manifest) 'Wrong registry path'
    $m = Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json
    Assert-Condition ($m.name -ceq 'com.dm.private_mesh' -and $m.type -ceq 'stdio') 'Invalid manifest'
    Assert-Condition ($m.path -ceq $exe) 'Wrong executable path'
    Assert-Condition (@($m.allowed_origins).Count -eq 1 -and $m.allowed_origins[0] -ceq "chrome-extension://$Id/") 'Wrong allowed origin'
}
try {
    foreach ($bad in @('invalid', ('A' * 32), (('a' * 32) + [char]10))) {
        $rejected = $false
        try { & $install -ExtensionId $bad } catch { $rejected = $true }
        Assert-Condition $rejected 'Invalid extension ID accepted'
        Assert-Condition (-not (Test-Path $key) -and -not (Test-Path $target)) 'Invalid ID caused mutation'
    }
    Write-Host 'PASS malformed and uppercase ID rejection'
    $first = 'a' * 32
    $second = 'b' * 32
    function Assert-Refused([scriptblock]$Operation) {
        $rejected = $false
        try { & $Operation } catch { $rejected = $true }
        Assert-Condition $rejected 'Unsafe operation was accepted'
    }
    $env:LOCALAPPDATA = 'relative'
    try {
        Assert-Refused { & $install -ExtensionId $first }
        Assert-Refused { & $uninstall }
    } finally { $env:LOCALAPPDATA = $root }
    Write-Host 'PASS relative path rejected'
    Set-Content -LiteralPath $target -Value 'unrelated'
    Assert-Refused { & $install -ExtensionId $first }
    Assert-Refused { & $uninstall }
    Assert-Condition ((Get-Content -LiteralPath $target) -eq 'unrelated') 'Unrelated file changed'
    Remove-Item -LiteralPath $target
    Write-Host 'PASS non-directory target rejected'
    $null = New-Item -Path $key -Force
    Set-Item -LiteralPath $key -Value 'C:\unrelated\manifest.json'
    Assert-Refused { & $install -ExtensionId $first }
    Assert-Refused { & $uninstall }
    Assert-Condition ((Get-Item -LiteralPath $key).GetValue('') -eq 'C:\unrelated\manifest.json') 'Unrelated registration changed'
    Remove-Item -LiteralPath $key
    Write-Host 'PASS conflicting registration preserved'
    & $install -ExtensionId $first
    Assert-Registration $first
    Write-Host 'PASS install and registry'
    & $install -ExtensionId $second
    Assert-Registration $second
    Write-Host 'PASS reinstall replaces origin'
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $exe
    $psi.UseShellExecute = $false
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $p = [Diagnostics.Process]::Start($psi)
    try {
        $payload = [Text.Encoding]::UTF8.GetBytes('{"op":"status"}')
        $prefix = [BitConverter]::GetBytes([uint32]$payload.Length)
        $p.StandardInput.BaseStream.Write($prefix, 0, $prefix.Length)
        $p.StandardInput.BaseStream.Write($payload, 0, $payload.Length)
        $p.StandardInput.BaseStream.Flush()
        $p.StandardInput.Close()
        $read = $p.StandardOutput.BaseStream.CopyToAsync(($memory = New-Object IO.MemoryStream))
        Assert-Condition ($p.WaitForExit(15000)) 'Native host timeout'
        Assert-Condition ($read.Wait(5000)) 'Native output timeout'
        Assert-Condition ($p.ExitCode -eq 0) 'Native host failed'
        $bytes = $memory.ToArray()
        Assert-Condition ($bytes.Length -ge 4) 'Missing native message'
        Assert-Condition ([BitConverter]::ToUInt32($bytes, 0) -eq ($bytes.Length - 4)) 'Malformed native frame'
        $result = [Text.Encoding]::UTF8.GetString($bytes, 4, $bytes.Length - 4) | ConvertFrom-Json
        Assert-Condition ($result.ok -is [bool] -and $result.state -is [string]) 'Malformed status'
        Write-Host ('PASS native protocol; backend state: ' + $result.state)
    } finally {
        if (-not $p.HasExited) { $p.Kill(); $p.WaitForExit() }
        if ($null -ne $memory) { $memory.Dispose() }
        $p.Dispose()
    }
    $keep = Join-Path $target 'keep-me.txt'
    Set-Content -LiteralPath $keep -Value 'preserve'
    & $uninstall
    Assert-Condition (-not (Test-Path $key) -and -not (Test-Path $manifest) -and -not (Test-Path $exe) -and (Test-Path $keep)) 'Incorrect uninstall'
    Write-Host 'PASS uninstall preserves unrelated file'
    & $uninstall
    Write-Host 'PASS repeat uninstall'
} finally {
    if (Test-Path $key) { Remove-Item -Path $key -ErrorAction SilentlyContinue }
    $env:LOCALAPPDATA = $old
    Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
}
