@echo off
REM Non-admin PostgreSQL recovery attempt
setlocal enabledelayedexpansion

echo 🔧 PostgreSQL Recovery Utility
echo ================================
echo.

set PG_BIN=C:\Program Files\PostgreSQL\18\bin
set PG_DATA=C:\Program Files\PostgreSQL\18\data

echo [1] Attempting to stop PostgreSQL...
"%PG_BIN%\pg_ctl" -D "%PG_DATA%" stop -m immediate 2>nul
timeout /t 2 /nobreak >nul

echo [2] Attempting to start PostgreSQL...
"%PG_BIN%\pg_ctl" -D "%PG_DATA%" start 2>nul
timeout /t 3 /nobreak >nul

echo [3] Testing connection...
node -e "const pg = require('pg'); const c = new pg.Client({host: 'localhost', port: 5432, user: 'postgres', password: 'Sa@3734047', database: 'postgres', connectionTimeoutMillis: 5000}); c.connect((e) => { if (e) { console.error('Still recovering...'); process.exit(1); } else { console.log('✅ Connected!'); c.end(); } });"

if errorlevel 1 (
    echo.
    echo [4] Trying immediate mode...
    "%PG_BIN%\pg_ctl" -D "%PG_DATA%" restart -m immediate 2>nul
    timeout /t 3 /nobreak >nul
    
    echo [5] Testing again...
    node -e "const pg = require('pg'); const c = new pg.Client({host: 'localhost', port: 5432, user: 'postgres', password: 'Sa@3734047', database: 'postgres', connectionTimeoutMillis: 5000}); c.connect((e) => { if (e) { console.error('Still in recovery'); process.exit(1); } else { console.log('✅ Recovered!'); c.end(); process.exit(0); } });"
    
    if errorlevel 1 (
        echo ❌ Could not recover without admin privileges
        echo.
        echo Next steps - Run this in Admin PowerShell:
        echo   Stop-Service postgresql-x64-18 -Force; Start-Sleep 2; Start-Service postgresql-x64-18
    ) else (
        echo ✅ SUCCESS - Database recovered!
    )
) else (
    echo ✅ SUCCESS - Database recovered!
)

pause
