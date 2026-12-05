param(
  [string]$PreviewCli,
  [string]$VerifierCli
)

$ErrorActionPreference = 'Stop'
$avatar = Split-Path -Parent $PSScriptRoot
$project = Join-Path $avatar 'rive/source'
$exports = Join-Path $avatar 'rive/exports'
if (!$PreviewCli) {
  $toolsDir = Join-Path $env:TEMP 'portfolio-rive-cli-1.8.0'
  $PreviewCli = Join-Path $toolsDir 'rive.exe'
  if (!(Test-Path -LiteralPath $PreviewCli)) {
    $manifest = Invoke-RestMethod 'https://releases.rive.app/cli/v1.8.0/manifest.json'
    $asset = $manifest.artifacts.'windows-x64'
    New-Item -ItemType Directory -Path $toolsDir -Force | Out-Null
    $archive = Join-Path $toolsDir 'rive.tar.gz'
    Invoke-WebRequest ('https://releases.rive.app/cli/' + $asset.path) -OutFile $archive
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant() -ne $asset.sha256) {
      throw 'El SHA-256 de la CLI no coincide con el manifiesto oficial.'
    }
    tar -xzf $archive -C $toolsDir
    if ($LASTEXITCODE) { throw 'No se pudo extraer la CLI.' }
  }
}
python (Join-Path $PSScriptRoot 'build_rive.py')
if ($LASTEXITCODE) { throw 'Falló la generación de RML.' }
if ($VerifierCli) {
  & $VerifierCli $project --verify
  if ($LASTEXITCODE) { throw 'Falló la verificación de RML.' }
}
New-Item -ItemType Directory -Path $exports -Force | Out-Null
& $PreviewCli $project --once
if ($LASTEXITCODE) { throw 'Falló la compilación local. Usá la CLI 1.8.0 para --once.' }
Move-Item -LiteralPath (Join-Path $exports 'Portfolio Avatar.riv') -Destination (Join-Path $exports 'avatar.riv') -Force
