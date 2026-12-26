@echo off
cd /d "%~dp0"
echo ==========================================
echo  Starting Car Price Prediction Menu...
echo ==========================================
py -3 main.py
if errorlevel 1 (
    python main.py
)
pause
