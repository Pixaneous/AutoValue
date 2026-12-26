@echo off
cd /d "%~dp0"
echo ==========================================
echo  Starting Car Price Prediction Web App...
echo ==========================================
echo Opening browser at http://127.0.0.1:5000 ...
start "" http://127.0.0.1:5000
py -3 webapp\app.py
if errorlevel 1 (
    python webapp\app.py
)
pause
