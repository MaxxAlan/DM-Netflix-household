# Shared preflight for the read-only monitor. Not a race-proof sandbox.
function Assert-MeshInstallPaths {
    param([string]$Root, [string]$Target, [string]$Exe, [string]$Manifest, [string]$Key)
    if ($env:OS -ne 'Windows_NT') { throw 'Windows required.' }
    if ($Root -notmatch '^[A-Za-z]:\\[^:]*$' -or $Root -match '(^|\\)\.\.?($|\\)') {
        throw 'LOCALAPPDATA must be an absolute local drive path.'
    }
    $fullRoot = [IO.Path]::GetFullPath($Root)
    $directory = New-Object IO.DirectoryInfo -ArgumentList $Target
    while ($null -ne $directory) {
        if (Test-Path -LiteralPath $directory.FullName) {
            $item = Get-Item -LiteralPath $directory.FullName -Force -ErrorAction Stop
            if (-not $item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
                throw 'Unsafe installation directory or reparse point.'
            }
        }
        $directory = $directory.Parent
    }
    if (-not (Test-Path -LiteralPath $fullRoot -PathType Container)) {
        throw 'LOCALAPPDATA directory does not exist.'
    }
    foreach ($file in @($Exe, $Manifest)) {
        # Get-Item also exposes existing links rather than intentionally following them.
        $item = Get-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue
        if ($null -ne $item) {
            if ($item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
                throw 'Unsafe existing managed file.'
            }
        }
    }
    if (Test-Path -LiteralPath $Key) {
        $registration = Get-Item -LiteralPath $Key -ErrorAction Stop
        try {
            if ($registration.SubKeyCount -ne 0 -or $registration.ValueCount -ne 1 -or
                $registration.GetValueKind('') -ne [Microsoft.Win32.RegistryValueKind]::String -or
                $registration.GetValue('') -ine $Manifest) {
                throw 'Existing native host registration is not owned by this installation.'
            }
        } finally { $registration.Dispose() }
    }
}
