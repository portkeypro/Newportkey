@echo off
rem ===================================================================
rem  Double-click on the server to update Portkey_Dormitory.
rem  1) git pull this repo   2) copy Portkey_Dormitory into resources
rem  Does not touch the data folder (config and sorting results stay).
rem  Change RES_DIR below if the server keeps resources somewhere else.
rem ===================================================================
setlocal
set "RES_DIR=C:\Portkey\resources"
set "NAME=Portkey_Dormitory"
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

echo [1/2] Downloading the latest code...
git pull --ff-only
if errorlevel 1 (
  echo [X] git pull failed. Nothing was copied.
  goto :end
)
if not exist "%~dp0%NAME%\package.json" (
  echo [X] %NAME%\package.json not found in this repo. Nothing was copied.
  goto :end
)

echo [2/2] Copying %NAME% to %RES_DIR%\%NAME% ...
robocopy "%~dp0%NAME%" "%RES_DIR%\%NAME%" /MIR /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 (
  echo [X] Copy failed. Close anything that has the folder open and try again.
  goto :end
)

echo.
echo [OK] Updated. Now type this in the server console:
echo        ensure %NAME%
echo.
:end
pause
endlocal
