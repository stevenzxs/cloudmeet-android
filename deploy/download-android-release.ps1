[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^v?[0-9]+\.[0-9]+\.[0-9]+(?:[-+][A-Za-z0-9.-]+)?$')]
    [string] $Tag,

    [Parameter(Mandatory = $true)]
    [string] $OutputDirectory,

    [string] $Repository = 'stevenzxs/jm'
)

$ErrorActionPreference = 'Stop'
$assetName = 'cloudmeet-android.apk'
$manifestName = 'SHA256SUMS'
$release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repository/releases/tags/$([uri]::EscapeDataString($Tag))" -Headers @{ 'X-GitHub-Api-Version' = '2022-11-28' }
$assets = @($release.assets)
$apk = $assets | Where-Object name -eq $assetName | Select-Object -First 1
$manifest = $assets | Where-Object name -eq $manifestName | Select-Object -First 1

if (-not $apk -or -not $manifest) {
    throw "Release '$Tag' must contain $assetName and $manifestName."
}

$destinationRoot = [System.IO.Path]::GetFullPath($OutputDirectory)
New-Item -ItemType Directory -Force -Path $destinationRoot | Out-Null
$apkPath = Join-Path $destinationRoot $assetName
$manifestPath = Join-Path $destinationRoot $manifestName
Invoke-WebRequest -Uri $apk.browser_download_url -OutFile $apkPath
Invoke-WebRequest -Uri $manifest.browser_download_url -OutFile $manifestPath

$line = Get-Content -LiteralPath $manifestPath | Where-Object { $_ -match "^\s*[a-fA-F0-9]{64}\s+\*?$([regex]::Escape($assetName))\s*$" } | Select-Object -First 1
if (-not $line -or $line -notmatch '^\s*([a-fA-F0-9]{64})\s+\*?') {
    Remove-Item -LiteralPath $apkPath, $manifestPath -Force -ErrorAction SilentlyContinue
    throw "Release checksum manifest has no valid checksum for $assetName."
}

$expected = $Matches[1].ToLowerInvariant()
$actual = (Get-FileHash -LiteralPath $apkPath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actual -cne $expected) {
    Remove-Item -LiteralPath $apkPath, $manifestPath -Force -ErrorAction SilentlyContinue
    throw "SHA-256 verification failed for $assetName."
}

Remove-Item -LiteralPath $manifestPath -Force
Write-Output "Verified $apkPath (SHA-256 $actual)"
