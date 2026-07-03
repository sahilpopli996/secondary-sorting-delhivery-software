@echo off
REM This script requests admin privileges and restarts PostgreSQL
setlocal enabledelayedexpansion

REM Check if running as admin
openfiles >nul 2>&1
if errorlevel 1 (
    echo ⚠️  This script requires administrator privileges.
    echo Requesting elevation...
    REM Use PowerShell to elevate
    powershell -NoProfile -Command "Start-Process cmd -ArgumentList '/c \"%~f0\"' -Verb RunAs"
    exit /b
)

echo.
echo 🔧 Running with admin privileges
echo ================================================

REM Restart PostgreSQL
echo [Step 1] Restarting PostgreSQL service...
net stop postgresql-x64-18 >nul 2>&1
timeout /t 2 /nobreak
net start postgresql-x64-18
timeout /t 5 /nobreak

echo.
echo [Step 2] Testing database connection...
node -e "const pg = require('pg'); const c = new pg.Client({host: 'localhost', port: 5432, user: 'postgres', password: 'Sa@3734047', database: 'sorter_db'}); c.connect((e) => { if (e) { console.error('❌ Failed:', e.message); process.exit(1); } else { console.log('✅ Database connected!'); c.end(); } });"

if errorlevel 1 (
    echo.
    echo ❌ Database still not responding. Attempting secondary recovery...
    echo [Step 3] Using pg_ctl promote...
    "C:\Program Files\PostgreSQL\18\bin\pg_ctl" -D "C:\Program Files\PostgreSQL\18\data" promote
    timeout /t 3 /nobreak
    echo [Step 4] Testing again...
    node -e "const pg = require('pg'); const c = new pg.Client({host: 'localhost', port: 5432, user: 'postgres', password: 'Sa@3734047', database: 'sorter_db'}); c.connect((e) => { if (e) { console.error('❌ Still failed:', e.message); process.exit(1); } else { console.log('✅ Database recovered!'); c.end(); } });"
) else (
    echo.
    echo ✅ PostgreSQL successfully recovered from recovery mode!
)

echo.
echo Press any key to exit...
pause >nul
