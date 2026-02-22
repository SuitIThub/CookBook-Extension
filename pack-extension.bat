@echo off
setlocal enabledelayedexpansion
echo ========================================
echo CookBook Extension Packager
echo ========================================
echo.

REM Check if PowerShell is available
where powershell >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: PowerShell is not installed or not in PATH!
    echo PowerShell is required to create the ZIP package.
    echo.
    pause
    exit /b 1
)

REM Check if manifest.json exists
if not exist "manifest.json" (
    echo ERROR: manifest.json not found!
    echo Please make sure you're running this script from the extension directory.
    echo.
    pause
    exit /b 1
)

REM Extract version from manifest.json
set VERSION=
for /f "tokens=2 delims=:," %%a in ('findstr /c:"\"version\"" manifest.json') do (
    set "VERSION=%%a"
    set "VERSION=!VERSION:"=!"
    set "VERSION=!VERSION: =!"
)
if not defined VERSION (
    echo WARNING: Could not extract version from manifest.json, using default...
    set VERSION=1.0.0
)

REM Set the output filename with version
set "OUTPUT_FILE=CookBook-Extension-v%VERSION%.zip"
set "TEMP_DIR=temp_pack"

echo Version: %VERSION%
echo Output file: %OUTPUT_FILE%
echo.

REM Remove old package if it exists
if exist "%OUTPUT_FILE%" (
    echo Removing old package...
    del "%OUTPUT_FILE%"
)

REM Remove temp directory if it exists
if exist "%TEMP_DIR%" (
    echo Cleaning up old temp directory...
    rmdir /s /q "%TEMP_DIR%"
)

REM Create temp directory
echo Creating temporary directory...
mkdir "%TEMP_DIR%" 2>nul
mkdir "%TEMP_DIR%\icons" 2>nul

REM Verify and copy necessary files
echo Copying extension files...
set "FILES_COPIED=0"
set "FILES_MISSING=0"

if exist "manifest.json" (
    copy "manifest.json" "%TEMP_DIR%\" >nul
    set /a FILES_COPIED+=1
) else (
    echo ERROR: manifest.json not found!
    set /a FILES_MISSING+=1
)

if exist "content.js" (
    copy "content.js" "%TEMP_DIR%\" >nul
    set /a FILES_COPIED+=1
) else (
    echo ERROR: content.js not found!
    set /a FILES_MISSING+=1
)

if exist "sidebar.css" (
    copy "sidebar.css" "%TEMP_DIR%\" >nul
    set /a FILES_COPIED+=1
) else (
    echo ERROR: sidebar.css not found!
    set /a FILES_MISSING+=1
)

if exist "background.js" (
    copy "background.js" "%TEMP_DIR%\" >nul
    set /a FILES_COPIED+=1
) else (
    echo ERROR: background.js not found!
    set /a FILES_MISSING+=1
)

if %FILES_MISSING% GTR 0 (
    echo.
    echo ERROR: Missing required files! Cannot create package.
    echo.
    rmdir /s /q "%TEMP_DIR%" 2>nul
    pause
    exit /b 1
)

REM Copy icon files
echo Copying icons...
set "ICONS_COPIED=0"
if exist "icons\icon16.png" (
    copy "icons\icon16.png" "%TEMP_DIR%\icons\" >nul
    set /a ICONS_COPIED+=1
)
if exist "icons\icon48.png" (
    copy "icons\icon48.png" "%TEMP_DIR%\icons\" >nul
    set /a ICONS_COPIED+=1
)
if exist "icons\icon128.png" (
    copy "icons\icon128.png" "%TEMP_DIR%\icons\" >nul
    set /a ICONS_COPIED+=1
)

if %ICONS_COPIED% EQU 0 (
    echo WARNING: No icon files found in icons\ directory!
    echo The extension will work but may not display icons properly.
)

echo.
echo Files copied: %FILES_COPIED% core files, %ICONS_COPIED% icons

REM Create ZIP file using PowerShell
echo.
echo Creating ZIP package...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Compress-Archive -Path '%TEMP_DIR%\*' -DestinationPath '%OUTPUT_FILE%' -Force"

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ERROR: Failed to create ZIP package!
    echo.
    rmdir /s /q "%TEMP_DIR%" 2>nul
    pause
    exit /b 1
)

REM Clean up temp directory
echo Cleaning up temporary files...
rmdir /s /q "%TEMP_DIR%" 2>nul

REM Check if ZIP was created successfully
if exist "%OUTPUT_FILE%" (
    for %%A in ("%OUTPUT_FILE%") do set SIZE=%%~zA
    set /a SIZE_MB=%SIZE% / 1024 / 1024
    set /a SIZE_KB=%SIZE% / 1024
    
    echo.
    echo ========================================
    echo Package created successfully!
    echo ========================================
    echo Output: %OUTPUT_FILE%
    if %SIZE_MB% GTR 0 (
        echo Size: %SIZE_MB% MB
    ) else (
        echo Size: %SIZE_KB% KB
    )
    echo.
    echo You can now:
    echo 1. Load this as an unpacked extension in Chrome
    echo 2. Or submit it to the Chrome Web Store
    echo.
) else (
    echo.
    echo ERROR: Failed to create package!
    echo The ZIP file was not created.
    echo.
    pause
    exit /b 1
)

pause

