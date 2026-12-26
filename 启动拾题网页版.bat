@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal
if exist ".local\web\venv\Scripts\python.exe" set "PATH=%CD%\.local\web\venv\Scripts;%PATH%"
python -c "import fastapi, uvicorn; assert fastapi.__version__ == '0.139.2' and uvicorn.__version__ == '0.51.0'" >nul 2>&1
if errorlevel 1 (
  python -m venv .local\web\venv
  if errorlevel 1 goto failed
  set "PATH=%CD%\.local\web\venv\Scripts;%PATH%"
  ".local\web\venv\Scripts\python.exe" -m pip install -r backend\requirements.txt
  if errorlevel 1 goto failed
)
if not exist ".local\web\dist\index.html" (
  if not exist "node_modules\.bin\vite.cmd" (
    call npm.cmd ci
    if errorlevel 1 goto failed
  )
  call npm.cmd run build:web
  if errorlevel 1 goto failed
)
python -m backend
if errorlevel 1 goto failed
exit /b 0
:failed
echo 启动失败，请检查上方提示及 Python、Node.js 的安装。
pause
exit /b 1
