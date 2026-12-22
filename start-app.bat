@echo off
setlocal
cd /d "%~dp0"

set "URL=http://127.0.0.1:8765"

if not exist "config.json" (
  if exist "config.example.json" copy /Y "config.example.json" "config.json" >nul
)

powershell -NoProfile -Command "try { Invoke-WebRequest -Uri '%URL%/api/ping' -UseBasicParsing -TimeoutSec 1 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  start "" /B pythonw server.py
  if errorlevel 1 start "" /MIN python server.py
  timeout /t 2 /nobreak >nul
)

set "CHROME="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined CHROME if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined CHROME if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if defined CHROME (
  start "" "%CHROME%" --app=%URL% --window-size=1440,900
) else (
  start "" "%URL%"
)
