$ErrorActionPreference = "Continue"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = Join-Path $projectRoot ".env"

if (-not (Test-Path $envFile)) {
    $envFile = Join-Path $projectRoot ".env.example"
}

$config = @{}
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*([^#=\s]+)\s*=\s*(.*)\s*$') {
            $config[$matches[1]] = $matches[2]
        }
    }
}

$ollamaUrls = @()
if ($config.ContainsKey("OLLAMA_URLS")) {
    $ollamaUrls += $config["OLLAMA_URLS"].Split(",")
}
if ($config.ContainsKey("OLLAMA_URL")) {
    $ollamaUrls += $config["OLLAMA_URL"]
}
$ollamaUrls = $ollamaUrls | ForEach-Object { $_.Trim() } | Where-Object { $_ } | Select-Object -Unique

$chromaUrls = @()
if ($config.ContainsKey("CHROMA_URLS")) {
    $chromaUrls += $config["CHROMA_URLS"].Split(",")
}
if ($config.ContainsKey("CHROMA_URL")) {
    $chromaUrls += $config["CHROMA_URL"]
}
$chromaUrls = $chromaUrls | ForEach-Object { $_.Trim() } | Where-Object { $_ } | Select-Object -Unique

function Test-UrlList {
    param(
        [string[]]$Urls,
        [string]$Suffix
    )

    foreach ($base in $Urls) {
        $url = ($base.TrimEnd('/')) + $Suffix
        try {
            $response = Invoke-WebRequest -UseBasicParsing $url -TimeoutSec 3
            if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 300) {
                return @{ ok = $true; url = $url; status = $response.StatusCode }
            }
        } catch {
        }
    }

    return @{ ok = $false; url = $null; status = $null }
}

$ollama = Test-UrlList -Urls $ollamaUrls -Suffix "/api/tags"
$chroma = Test-UrlList -Urls $chromaUrls -Suffix "/api/v1/heartbeat"
$ollamaUrl = if ($ollama.url) { $ollama.url } else { "" }
$chromaUrl = if ($chroma.url) { $chroma.url } else { "" }

Write-Host "Ollama URLs:" ($ollamaUrls -join ", ")
Write-Host "Chroma URLs:" ($chromaUrls -join ", ")
Write-Host ""
Write-Host "Ollama reachable:" $ollama.ok $ollamaUrl
Write-Host "Chroma reachable:" $chroma.ok $chromaUrl
