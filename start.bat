@echo off
cd /d "%~dp0"
node "%~dp0server.mjs"
echo.
echo Server stopped. Press any key to close.
pause >nul
