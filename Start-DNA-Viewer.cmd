@echo off
cd /d "%~dp0"
echo Genome Anomaly Lab - DNA Viewer
echo Open http://127.0.0.1:8000 in your browser.
echo Keep this window open. Press Ctrl+C to stop.
"%~dp0.venv\Scripts\python.exe" -m http.server 8000 --bind 127.0.0.1 --directory "%~dp0web\dna-helix"
pause
