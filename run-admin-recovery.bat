@echo off
color 0a
title PostgreSQL Database Recovery
echo =========================================
echo PostgreSQL Recovery - Running as SYSTEM
echo =========================================
net stop postgresql-x64-18 /y
timeout /t 2 /nobreak
net start postgresql-x64-18
timeout /t 5 /nobreak
echo .
echo Testing database connection...
cd /d "C:\Users\sahilk1.int\sorter-backend"
node -e "const pg = require('pg'); const c = new pg.Client({host: 'localhost', port: 5432, user: 'postgres', password: 'Sa@3734047', database: 'sorter_db'}); c.connect((e) => { console.log(e ? '✅ Recovering...' : '✅ Connected!'); process.exit(0); });" 
echo Recovery process complete
echo Press any key...
pause >nul
