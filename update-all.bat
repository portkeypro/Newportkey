@echo off
rem ===================================================================
rem  Double-click on the server to update EVERY resource in this repo.
rem  1) git pull this repo
rem  2) copy each folder that has a package.json into resources
rem  Only folders that exist in this repo are touched. Other resources
rem  on the server and the data folder are left alone.
rem  Change RES_DIR below if the server keeps resources somewhere else.
rem ===================================================================
setlocal EnableDelayedExpansion
set "RES_DIR=C:\Portkey\resources"
cd /d "%~dp0"

where git >nul 2>nul
if errorlevel 1 (
  echo [X] Git is not installed. Install Git for Windows first.
  goto :end
)
if not exist "%RES_DIR%" (
  echo [X] Folder not found: %RES_DIR%
  echo     Edit RES_DIR at the top of this file.
  goto :end
)

echo update-all 0.2.0 - %date% %time%
echo Downloading the latest code...
git pull --ff-only
if errorlevel 1 (
  echo [X] git pull failed. Nothing was copied.
  goto :end
)

set "DONE="
set "FAILED="
for /d %%D in ("%~dp0*") do (
  if exist "%%D\package.json" (
    echo Copying %%~nxD ...
    robocopy "%%D" "%RES_DIR%\%%~nxD" /MIR /NFL /NDL /NJH /NJS /NP >nul
    if errorlevel 8 (
      set "FAILED=!FAILED! %%~nxD"
    ) else (
      set "VER=?"
      for /f "tokens=2 delims=:, " %%V in ('findstr /i /c:"version" "%%D\package.json"') do set "VER=%%~V"
      echo    %%~nxD  v!VER!
      set "DONE=!DONE! %%~nxD"
    )
  )
)

echo.
if defined FAILED echo [X] Copy failed for:%FAILED%
if not defined DONE (
  echo [X] Nothing was updated.
  goto :end
)
echo [OK] Updated:%DONE%
echo.
echo Now type this in the server console for each one:
echo   restart = resource is already running (most cases)
echo   ensure  = resource has never been started on this server
for %%N in (%DONE%) do echo        restart %%N
echo.
:end
pause
endlocal
