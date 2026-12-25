@echo off
rem Double-click on the server to start the game server.
rem Keep this window open: it restarts the server at the times set in-game
rem (Home menu, Discord status page) and after a crash.
rem The work is done in start-server.ps1. Everything is on one line so this
rem file can be replaced by git pull while it is running.
title start-server.bat
cd /d "%~dp0" & powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-server.ps1" %* & echo. & pause & exit /b
