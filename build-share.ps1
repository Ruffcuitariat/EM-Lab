$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$entryHtml = [IO.File]::ReadAllText((Join-Path $projectRoot 'index.html'))
$releaseName = [regex]::Match($entryHtml, '电磁参数计算平台_EM-Lab_v\d+').Value
if (-not $releaseName) { throw 'Cannot determine release version from index.html.' }

# Explicit allowlist: never package the whole development directory.
$publicFiles = @(
    'index.html', 'styles.css', 'app.js', 'physics.js', 'surface.js',
    'palettes.js', 'dielectric.js', 'dielectric-ui.js', 'loss-surface.js',
    'oblique-ui.js', 'filling.js',
    'README.md', 'THIRD_PARTY.md', 'LOSS_METHOD.md', 'OBLIQUE_METHOD.md',
    '.gitignore', '.nojekyll', 'build-share.ps1',
    'vendor/xlsx.full.min.js', 'vendor/papaparse.min.js',
    'vendor/plotly.min.js', 'vendor/three.min.js', 'vendor/OrbitControls.js',
    'vendor/lucide.min.js', 'vendor/fmin.js', 'vendor/fmin.LICENSE'
)
foreach ($relativePath in $publicFiles) {
    if (-not (Test-Path -LiteralPath (Join-Path $projectRoot $relativePath) -PathType Leaf)) {
        throw "Missing public file: $relativePath"
    }
}

$archivePath = Join-Path $projectRoot "$releaseName.zip"
Add-Type -AssemblyName System.IO.Compression.FileSystem
# Explicit entries include dotfiles and use portable forward slashes.
$stream = [IO.File]::Open($archivePath, [IO.FileMode]::Create)
try {
    $archive = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create, $true)
    try {
        foreach ($relativePath in $publicFiles) {
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $archive, (Join-Path $projectRoot $relativePath), $relativePath,
                [IO.Compression.CompressionLevel]::Optimal
            )
        }
    } finally { $archive.Dispose() }
} finally { $stream.Dispose() }

$archive = [IO.Compression.ZipFile]::OpenRead($archivePath)
try {
    if ($archive.Entries.Count -ne $publicFiles.Count) { throw 'Unexpected archive entry count.' }
    foreach ($entry in $archive.Entries) {
        if ($entry.FullName -cnotin $publicFiles) { throw "Unexpected public file: $($entry.FullName)" }
    }
} finally { $archive.Dispose() }
Get-Item -LiteralPath $archivePath | Select-Object Name, Length
