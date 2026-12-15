@echo off
setlocal
pushd "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 18+ to build a new album. Existing HTML files need no installation.
  pause
  exit /b 1
)
node tools\build.cjs
if errorlevel 1 (
  pause
  exit /b 1
)
start "" "%CD%\out\Christmas.html"
popd
