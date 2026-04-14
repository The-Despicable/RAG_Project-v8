$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $projectRoot "backend"

Set-Location $backendDir

if (-not (Test-Path ".env")) {
    if (Test-Path (Join-Path $projectRoot ".env")) {
        Copy-Item (Join-Path $projectRoot ".env") ".env" -Force
    } elseif (Test-Path (Join-Path $projectRoot ".env.example")) {
        Copy-Item (Join-Path $projectRoot ".env.example") ".env" -Force
    }
}

Write-Host "Starting backend from $backendDir"
node server.js
