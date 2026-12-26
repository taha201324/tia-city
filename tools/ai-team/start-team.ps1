$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $repoRoot

$model = 'qwen3.5:2b'

if (-not (Get-Command 'ollama' -ErrorAction SilentlyContinue)) {
    Write-Host 'Ollama is not installed or is not on PATH.' -ForegroundColor Yellow
    Write-Host 'Install it from https://ollama.com/download/windows'
    exit 1
}

Write-Host 'Checking Ollama...' -ForegroundColor Cyan
$models = & ollama list
if ($LASTEXITCODE -ne 0) {
    throw 'Ollama is installed but unavailable. Start the Ollama app and try again.'
}

$modelFound = ($models | Out-String) -match '(?m)^qwen3\.5:2b\s'
if (-not $modelFound) {
    Write-Host 'Downloading Qwen 3.5 2B (about 2.7–3.1 GB)...' -ForegroundColor Cyan
    & ollama pull $model
    if ($LASTEXITCODE -ne 0) {
        throw 'Model download failed. Check the connection and retry: ollama pull qwen3.5:2b'
    }
}

Write-Host ''
Write-Host 'Launching the TIA CITY local AI team...' -ForegroundColor Green
Write-Host 'Default agent: tia-director'
Write-Host 'Model: qwen3.5:2b (local inference; no paid API)'
Write-Host 'Use one implementation agent at a time on this 16 GB PC.'
Write-Host 'Git push and direct main-branch operations are blocked.'
Write-Host ''

& ollama launch opencode --model $model
exit $LASTEXITCODE
