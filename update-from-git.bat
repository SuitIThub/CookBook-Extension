@echo off
echo ========================================
echo CookBook Extension - Git Update
echo ========================================
echo.

REM Check if git is available
where git >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Git is not installed or not in PATH!
    echo Please install Git or add it to your system PATH.
    echo.
    pause
    exit /b 1
)

REM Check if we're in a git repository
git rev-parse --git-dir >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: This directory is not a git repository!
    echo Please make sure you're running this script from the extension directory.
    echo.
    pause
    exit /b 1
)

echo Fetching latest changes from remote...
git fetch

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ERROR: Failed to fetch from remote repository!
    echo Please check your internet connection and git remote configuration.
    echo.
    pause
    exit /b 1
)

echo.
echo Pulling latest changes...
git pull

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ERROR: Failed to pull changes!
    echo There may be conflicts or uncommitted changes.
    echo Please resolve any conflicts manually.
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================
echo Update completed successfully!
echo ========================================
echo.
echo The extension has been updated with the latest changes.
echo You may need to reload the extension in Chrome:
echo 1. Go to chrome://extensions/
echo 2. Click the reload icon for CookBook Extension
echo.

pause

