$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
Write-Host ""
Write-Host "CREATOR STUDIO - DESKTOP ENGINE SETUP" -ForegroundColor Magenta
Write-Host "This installs free local tools. Ollama is optional."
Write-Host ""

if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
  Write-Host "winget was not found. Please install Python 3.11+ and FFmpeg manually." -ForegroundColor Yellow
  Write-Host "Python: https://www.python.org/downloads/"
  Write-Host "FFmpeg: https://ffmpeg.org/download.html"
  Read-Host "Press Enter to close"
  exit 1
}

if (-not (Get-Command py -ErrorAction SilentlyContinue) -and -not (Get-Command python -ErrorAction SilentlyContinue)) {
  Write-Host "Installing Python 3.12..."
  winget install --id Python.Python.3.12 -e --accept-package-agreements --accept-source-agreements
}
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
  Write-Host "Installing FFmpeg..."
  winget install --id Gyan.FFmpeg -e --accept-package-agreements --accept-source-agreements
}

# Refresh PATH for newly installed tools.
$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
$python = Get-Command py -ErrorAction SilentlyContinue
if ($python) { py -3 -m venv .venv } else { python -m venv .venv }
if ($LASTEXITCODE -ne 0) { throw "Could not create the Python environment." }
& .\.venv\Scripts\python.exe -m pip install --upgrade pip
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
if ($LASTEXITCODE -ne 0) { throw "Python dependency installation failed." }

if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
  Write-Host "FFmpeg installation may require a new terminal. Restart this script after installation." -ForegroundColor Yellow
  Read-Host "Press Enter to close"
  exit 1
}
$server = Start-Process -FilePath (Join-Path $PSScriptRoot ".venv\Scripts\python.exe") -ArgumentList "server.py" -WorkingDirectory $PSScriptRoot -PassThru -NoNewWindow
Start-Sleep -Seconds 3
Start-Process "http://127.0.0.1:8765"
Wait-Process -Id $server.Id
