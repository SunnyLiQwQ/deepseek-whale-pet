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
rem electron@45 no longer downloads its binary in npm install, so try Electron's
rem own installer once when dist is missing, then show clear instructions.
if not exist "node_modules\electron\dist\electron.exe" (
    if exist "node_modules\electron\install.js" (
        echo Electron binary not found. Downloading via node_modules\electron\install.js ...
        call node node_modules\electron\install.js
    )
)
if not exist "node_modules\electron\dist\electron.exe" (
    echo [ERROR] Electron binary not found.
    echo Run: npm install
    echo If node_modules\electron exists but dist is missing, run:
    echo     node node_modules\electron\install.js
    pause
    exit /b 1
)

rem Unblock the Electron binary and its DLLs. Files downloaded by npm carry a
rem Mark-of-the-Web, which triggers Windows' "Windows protected your PC" warning.
rem Unblock-File removes that mark. (It does NOT remove the separate "publisher
rem could not be verified" prompt, which Windows shows for any unsigned exe and
rem is harmless - just click Run/Yes.)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d='%~dp0node_modules\electron\dist'; if (Test-Path -LiteralPath $d) { Get-ChildItem -LiteralPath $d -Recurse -File | ForEach-Object { Unblock-File -LiteralPath $_.FullName -ErrorAction SilentlyContinue } }"

rem If the project was extracted into a Low-integrity folder (for example an
rem AI-agent sandbox workspace), Windows launches Electron at Low integrity and
rem it crashes on startup (0x80000003) because it cannot write to %APPDATA%.
rem Detect this via icacls and restore Medium integrity, which is inherited by
rem every file below the project root.
echo Checking folder integrity level...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=(Get-Location).Path; $m = (& icacls $d 2>&1 | Out-String); if ($m -match 'Low Mandatory Level') { Write-Host 'Low-integrity folder detected, restoring Medium integrity...'; & icacls $d /setintegritylevel '(OI)(CI)M' /C /Q | Out-Null } else { Write-Host 'OK' }"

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
