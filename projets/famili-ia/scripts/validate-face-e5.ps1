$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$exitCode = 0

Push-Location $projectRoot
try {
  & npm.cmd run test:e5:synthetic
  $exitCode = $LASTEXITCODE
} finally {
  Pop-Location
}

if ($exitCode -ne 0) {
  exit $exitCode
}

Write-Host "Synthetic E5 subset passed; no APK/device measurement or E.4/E.6 qualification is implied."
