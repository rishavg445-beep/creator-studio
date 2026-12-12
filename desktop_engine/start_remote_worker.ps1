$ErrorActionPreference = "Stop"
$EngineDir = $PSScriptRoot
$Python = Join-Path $EngineDir ".venv\Scripts\python.exe"
if (-not (Test-Path $Python)) { throw "First run install_claude_mcp.ps1 to create the Python environment." }
if (-not $env:CREATOR_REMOTE_MCP_URL) { $env:CREATOR_REMOTE_MCP_URL = Read-Host "Paste your deployed HTTPS MCP service base URL (example https://your-service.onrender.com)" }
if (-not $env:CREATOR_MCP_TOKEN) { $env:CREATOR_MCP_TOKEN = Read-Host "Paste the Creator Studio connector key from your hosting dashboard" }
& $Python (Join-Path $EngineDir "remote_worker.py")
