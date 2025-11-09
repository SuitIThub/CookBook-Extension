@echo off
echo ========================================
echo CookBook Extension Packager
echo ========================================
echo.

REM Set the output filename with version and date
set "OUTPUT_FILE=CookBook-Extension-v1.0.0.zip"
set "TEMP_DIR=temp_pack"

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
mkdir "%TEMP_DIR%"
mkdir "%TEMP_DIR%\icons"

REM Copy necessary files
echo Copying extension files...
copy "manifest.json" "%TEMP_DIR%\" >nul
copy "content.js" "%TEMP_DIR%\" >nul
copy "sidebar.css" "%TEMP_DIR%\" >nul
copy "background.js" "%TEMP_DIR%\" >nul

REM Copy icon files
echo Copying icons...
if exist "icons\icon16.png" copy "icons\icon16.png" "%TEMP_DIR%\icons\" >nul
if exist "icons\icon48.png" copy "icons\icon48.png" "%TEMP_DIR%\icons\" >nul
if exist "icons\icon128.png" copy "icons\icon128.png" "%TEMP_DIR%\icons\" >nul

REM Create ZIP file using PowerShell
echo Creating ZIP package...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Compress-Archive -Path '%TEMP_DIR%\*' -DestinationPath '%OUTPUT_FILE%' -Force"

REM Clean up temp directory
echo Cleaning up...
rmdir /s /q "%TEMP_DIR%"

REM Check if ZIP was created successfully
if exist "%OUTPUT_FILE%" (
    echo.
    echo ========================================
    echo Package created successfully!
    echo ========================================
    echo Output: %OUTPUT_FILE%
    echo.
    echo You can now:
    echo 1. Load this as an unpacked extension in Chrome
    echo 2. Or submit it to the Chrome Web Store
    echo.
) else (
    echo.
    echo ERROR: Failed to create package!
    echo.
    pause
    exit /b 1
)

pause

