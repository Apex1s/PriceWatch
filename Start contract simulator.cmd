@echo off
title PriceWatch contract simulator
cd /d "%~dp0"
where python >nul 2>nul || (echo Python was not found. Install it from python.org, then try again. & pause & exit /b 1)
echo Contract simulator: http://127.0.0.1:8790
echo Keep this window open while you use it. Close it to stop.
start "" http://127.0.0.1:8790
python -m http.server 8790 --bind 127.0.0.1 --directory sim\web
pause
