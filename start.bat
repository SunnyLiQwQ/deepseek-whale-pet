@echo off
rem ============================================================
rem  Deepseek Whale Pet launcher
rem  Double-click to start. First run auto-builds the renderer.
rem ============================================================
setlocal
chcp 65001 >nul

rem switch to this script's directory (project root)
cd /d "%~dp0"

rem clear env vars that interfere with Electron
set "ELECTRON_RUN_AS_NODE="
set "ELECTRON_SKIP_BINARY_DOWNLOAD=1"

rem check dependencies
if not exist "node_modules\electron\dist\electron.exe" (
    echo [ERROR] Electron not found. Run: npm install
    pause
    exit /b 1
)

rem Unblock the Electron binary and its DLLs. Files downloaded by npm carry a
rem Mark-of-the-Web that makes Windows warn "publisher could not be verified"
rem for the unsigned Electron build; this removes that mark.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d='%~dp0node_modules\electron\dist'; if (Test-Path -LiteralPath $d) { Get-ChildItem -LiteralPath $d -Recurse -File | ForEach-Object { Unblock-File -LiteralPath $_.FullName -ErrorAction SilentlyContinue } }"

rem build renderer
echo Building renderer...
call node scripts\build.mjs
if errorlevel 1 (
    echo [ERROR] Build failed. See above.
    pause
    exit /b 1
)

rem Launch the pet as a fully detached process via PowerShell Start-Process.
rem This breaks the console handle inheritance that makes cmd wait on electron.
echo Starting desktop pet...
powershell -NoProfile -Command "Start-Process -FilePath '%~dp0node_modules\electron\dist\electron.exe' -ArgumentList '%~dp0.' -WorkingDirectory '%~dp0'"

endlocal
exit /b 0
