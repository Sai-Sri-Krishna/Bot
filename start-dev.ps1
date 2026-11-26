# ==============================================================================
# NEC AI Voice Assistant — One-Click Development Launcher
# Opens Spring Boot (:8081), FastAPI (:8000), and Angular (:4200) in separate
# terminal windows with hot-reload enabled.
# ==============================================================================

$root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Test-PortListening([int]$Port) {
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return $null -ne $conn
}

# Locate Maven
$mvnCmd = (Get-Command mvn -ErrorAction SilentlyContinue).Source
if (-not $mvnCmd) {
    $fallbackMvn = "C:\tools\apache-maven-3.9.6\bin\mvn.cmd"
    if (Test-Path $fallbackMvn) { $mvnCmd = $fallbackMvn } else { $mvnCmd = "mvn" }
}

Write-Host "Starting NEC AI Voice Assistant services..." -ForegroundColor Cyan

# 1. Spring Boot (:8081)
if (Test-PortListening 8081) {
    Write-Host "[Spring Boot] Already listening on port 8081." -ForegroundColor Yellow
} else {
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\nec-backend-spring'; `$Host.UI.RawUI.WindowTitle = 'NEC Spring Boot (:8081)'; & '$mvnCmd' spring-boot:run"
    Write-Host "[Spring Boot] Launched on port 8081 (hot-reload via DevTools)." -ForegroundColor Green
}

# 2. FastAPI (:8000)
if (Test-PortListening 8000) {
    Write-Host "[FastAPI] Already listening on port 8000." -ForegroundColor Yellow
} else {
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\nec-backend-ai'; `$Host.UI.RawUI.WindowTitle = 'NEC FastAPI AI (:8000)'; python -m uvicorn main:app --reload --port 8000"
    Write-Host "[FastAPI] Launched on port 8000 (--reload enabled)." -ForegroundColor Green
}

# 3. Angular (:4200)
if (Test-PortListening 4200) {
    Write-Host "[Angular] Already listening on port 4200." -ForegroundColor Yellow
} else {
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\nec-frontend'; `$Host.UI.RawUI.WindowTitle = 'NEC Angular (:4200)'; npm start"
    Write-Host "[Angular] Launched on port 4200 (live-reload enabled)." -ForegroundColor Green
}

Write-Host "`nOpen http://localhost:4200/ once compilation finishes." -ForegroundColor Cyan

