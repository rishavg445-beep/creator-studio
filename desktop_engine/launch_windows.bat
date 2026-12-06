@echo off
setlocal
cd /d "%~dp0"
echo.
echo  CREATOR STUDIO - DESKTOP ENGINE
echo  First run installs Python packages. FFmpeg is also required.
echo.
where py >nul 2>nul
if errorlevel 1 (
  echo Python 3.11 or newer was not found. Install it from https://www.python.org/downloads/
  pause
  exit /b 1
)
if not exist ".venv\Scripts\python.exe" (
  py -3 -m venv .venv
  if errorlevel 1 goto failed
)
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r requirements.txt
if errorlevel 1 goto failed
where ffmpeg >nul 2>nul
if errorlevel 1 (
  echo.
  echo FFmpeg was not found. Install FFmpeg and add its bin folder to PATH.
  echo Guide: https://ffmpeg.org/download.html
  pause
  exit /b 1
)
start "" http://127.0.0.1:8765
python server.py
goto end
:failed
echo Setup failed. Check the error above.
pause
:end
endlocal
