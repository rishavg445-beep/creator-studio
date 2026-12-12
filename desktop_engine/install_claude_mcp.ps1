$ErrorActionPreference = "Stop"
$EngineDir = $PSScriptRoot
$Python = Join-Path $EngineDir ".venv\Scripts\python.exe"
Write-Host ""
Write-Host "CREATOR STUDIO - CLAUDE MCP CONNECTOR SETUP" -ForegroundColor Magenta
if (-not (Test-Path $Python)) {
  Write-Host "Creating the Python environment..."
  if (Get-Command py -ErrorAction SilentlyContinue) { py -3 -m venv (Join-Path $EngineDir ".venv") }
  elseif (Get-Command python -ErrorAction SilentlyContinue) { python -m venv (Join-Path $EngineDir ".venv") }
  else { throw "Install Python 3.11+ from https://www.python.org/downloads/ and select Add Python to PATH." }
}
& $Python -m pip install --upgrade pip
& $Python -m pip install -r (Join-Path $EngineDir "requirements.txt")
if ($LASTEXITCODE -ne 0) { throw "Python package installation failed." }

$ClaudeDir = Join-Path $env:APPDATA "Claude"
$ConfigPath = Join-Path $ClaudeDir "claude_desktop_config.json"
New-Item -ItemType Directory -Force -Path $ClaudeDir | Out-Null
if (Test-Path $ConfigPath) {
  $raw = Get-Content $ConfigPath -Raw
  if ([string]::IsNullOrWhiteSpace($raw)) { $config = [pscustomobject]@{} }
  else { $config = $raw | ConvertFrom-Json }
} else { $config = [pscustomobject]@{} }
if (-not $config.PSObject.Properties["mcpServers"]) {
  $config | Add-Member -MemberType NoteProperty -Name "mcpServers" -Value ([pscustomobject]@{})
}
$serverConfig = [pscustomobject]@{
  command = $Python
  args = @((Join-Path $EngineDir "mcp_server.py"))
  cwd = $EngineDir
  env = @{ PYTHONUNBUFFERED = "1" }
}
if ($config.mcpServers.PSObject.Properties["creator-studio"]) {
  $config.mcpServers."creator-studio" = $serverConfig
} else {
  $config.mcpServers | Add-Member -MemberType NoteProperty -Name "creator-studio" -Value $serverConfig
}
$backup = $null
if (Test-Path $ConfigPath) {
  $backup = "$ConfigPath.backup-$(Get-Date -Format yyyyMMdd-HHmmss)"
  Copy-Item $ConfigPath $backup
}
$config | ConvertTo-Json -Depth 30 | Set-Content -Path $ConfigPath -Encoding UTF8
Write-Host ""
Write-Host "Claude MCP connector has been added." -ForegroundColor Green
Write-Host "Config: $ConfigPath"
if ($backup) { Write-Host "Previous config backup: $backup" }
Write-Host ""
Write-Host "Completely quit Claude Desktop, then open it again."
Write-Host "The MCP server starts the local Creator Studio engine on demand."
Read-Host "Press Enter to close"
