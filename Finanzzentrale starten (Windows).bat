@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js fehlt. Bitte von https://nodejs.org ^(LTS^) installieren und erneut starten.
  start https://nodejs.org/de/download
  pause
  exit /b 1
)
if not exist node_modules call npm install --omit=dev
node server\index.js --open
pause
