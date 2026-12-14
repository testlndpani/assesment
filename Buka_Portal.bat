@echo off
title Portal Asesmen L&D - Server Lokal
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  node "%~dp0local-server.js" --open
  goto :eof
)
where python >nul 2>nul
if %errorlevel%==0 (
  start "" "http://127.0.0.1:8080/index.html"
  python -m http.server 8080 --bind 127.0.0.1
  goto :eof
)
echo [INFO] Node.js atau Python tidak ditemukan di PATH.
echo Buka index.html lewat VS Code Live Server atau install Node.js terlebih dahulu.
pause
