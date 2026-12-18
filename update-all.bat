@echo off
rem Double-click on the server to update every resource in this repo.
rem The work is done in update-all.ps1. Everything is on one line so this
rem file can be replaced by git pull while it is running.
cd /d "%~dp0" & powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0update-all.ps1" %* & echo. & pause & exit /b
