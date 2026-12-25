@echo off
rem Double-click once on the server to put the web control panel on the internet.
rem The work is done in setup-web.ps1. Everything is on one line so this
rem file can be replaced by git pull while it is running.
title setup-web.bat
cd /d "%~dp0" & powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-web.ps1" %* & echo. & pause & exit /b
