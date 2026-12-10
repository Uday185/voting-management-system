$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js is not installed or is not available on PATH.'
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw 'npm is not installed or is not available on PATH.'
}

if (-not (Test-Path (Join-Path $root 'node_modules'))) {
  throw "Backend dependencies are missing. Run 'npm install' in $root first."
}

if (-not (Test-Path (Join-Path $root 'client\node_modules'))) {
  throw "Frontend dependencies are missing. Run 'npm install' in $root\client first."
}

Start-Process powershell -ArgumentList '-NoExit', '-Command', `
  "Set-Location '$root'; npm start"

Start-Process powershell -ArgumentList '-NoExit', '-Command', `
  "Set-Location '$root\client'; npm run dev -- --host 0.0.0.0"

Start-Sleep -Seconds 3
Write-Host 'Backend:  http://localhost:3001'
Write-Host 'Frontend: http://localhost:5173'
Start-Process 'http://localhost:5173'
