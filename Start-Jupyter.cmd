@echo off
cd /d "%~dp0"
set "JUPYTER_RUNTIME_DIR=%~dp0.jupyter-runtime"
set "IPYTHONDIR=%~dp0.venv\ipython"
set "MPLCONFIGDIR=%~dp0.venv\matplotlib-config"
"%~dp0.venv\Scripts\python.exe" -m jupyterlab
pause
