@echo off
cd /d "%~dp0"
set "HOST=127.0.0.1"
set "PORT=3000"
echo Open http://127.0.0.1:3000/ after the server starts
node server/start.js
pause
