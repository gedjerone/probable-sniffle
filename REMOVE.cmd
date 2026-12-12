@echo off
setlocal
chcp 65001 >nul
choice /M "Remove VibeKit skills and stop autostart"
if errorlevel 2 exit /b
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0windows\setup.ps1" -Mode Remove
pause
