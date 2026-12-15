@echo off
cd /d "%~dp0"
if not exist node_modules\vite\bin\vite.js call npm.cmd ci
if errorlevel 1 (pause & exit /b 1)
call npm.cmd run build
if errorlevel 1 (pause & exit /b 1)
set "HOST=0.0.0.0"
set "PORT=3000"
call npm.cmd start
if errorlevel 1 pause
