@echo off
rem Double-click to start. The first run needs internet once to install two packages.
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  python -m venv .venv || goto :fail
)
.venv\Scripts\python -c "import cv2, numpy" 2>nul || .venv\Scripts\python -m pip install -r requirements.txt || goto :fail
.venv\Scripts\python app.py %*
goto :eof
:fail
echo.
echo Setup failed. Check that Python 3.10 or newer is installed and on PATH.
pause
