📋 COMPLETE MIGRATION CHECKLIST FOR NEW LAPTOP
================================================

## STEP 1: BACKUP TO GOOGLE DRIVE (Do this NOW)

### Already Backed Up ✅
- sorter_backend folder
- .env file
- PostgreSQL folder

### STILL NEED TO BACKUP:

1. **PostgreSQL Database Dump** (CRITICAL - contains all your data)
   - Location: Export as SQL file
   - What to do:
     a) Open Command Prompt/PowerShell
     b) Run: pg_dump -U postgres -h localhost sorter_db > C:\backup_sorter_db.sql
     c) Upload backup_sorter_db.sql to Google Drive

2. **package-lock.json** (inside sorter_backend folder)
   - Path: sorter_backend/package-lock.json
   - Already in folder if you copied it fully

3. **Node.js Installation File**
   - Download: https://nodejs.org/en/download/
   - Get LTS version (or match your current version)
   - Keep the .exe installer file

4. **PostgreSQL Installation File** 
   - Download: https://www.postgresql.org/download/windows/
   - Get version 18 (or your current version)
   - Keep the .exe installer file

5. **Any Other Custom Files:**
   - Check if sorter_backend has other important subfolders:
     a) src/ (source code)
     b) node_modules/ (optional - can reinstall with npm)
     c) logs/ (if contains important data)
     d) uploads/ or data/ folders (if any custom data)
     e) .git/ folder (if using Git - contains version history)

================================================

## STEP 2: INSTALL ON NEW LAPTOP (In this order)

### 1. Install Node.js
   - Run the .exe installer you downloaded
   - Use default settings
   - Verify: Open PowerShell and run: node --version
   - Should show: v18.x.x or v20.x.x (whatever you had)

### 2. Install PostgreSQL
   - Run the .exe installer
   - **IMPORTANT**: When prompted for password, use: Sa@3734047
   - Port: 5432 (default)
   - Locale: en_US
   - Verify: Open PowerShell and run: psql --version
   - Should show: psql (PostgreSQL) 18.x

### 3. Restore PostgreSQL Database
   - Command:
     psql -U postgres -h localhost < C:\path\to\backup_sorter_db.sql
   - This restores all your database tables and data

### 4. Setup sorter_backend Folder
   - Copy sorter_backend folder from Google Drive
   - Place it somewhere like: C:\Users\YourUsername\sorter_backend

### 5. Install npm Dependencies
   - Open PowerShell
   - Navigate: cd C:\Users\YourUsername\sorter_backend
   - Run: npm install
   - Wait for all packages to install (shows: "added X packages")

### 6. Setup .env File
   - Copy .env from Google Drive
   - Place in: C:\Users\YourUsername\sorter_backend\.env
   - Verify it has:
     - DB_HOST=localhost
     - DB_PORT=5432
     - DB_USER=postgres
     - DB_PASSWORD=Sa@3734047
     - DB_NAME=sorter_db

### 7. Start the Application
   - PowerShell command: node src/app.js
   - Should show: "Server running on port 3000"

================================================

## STEP 3: ADDITIONAL PROGRAMS TO INSTALL (Optional but Recommended)

1. **VS Code** (code editor)
   - Download: https://code.visualstudio.com/
   - Extensions to install:
     a) Copilot
     b) PostgreSQL Explorer (for database viewing)
     c) REST Client (for testing APIs)

2. **Postman** (for API testing)
   - Download: https://www.postman.com/downloads/
   - Use for testing your API endpoints

3. **DBeaver** (database GUI client)
   - Download: https://dbeaver.io/download/
   - Better interface than pgAdmin for database management

4. **Git** (version control - optional)
   - Download: https://git-scm.com/download/win
   - If your sorter_backend has .git folder

================================================

## GOOGLE DRIVE FOLDER STRUCTURE (Organize Like This)

📁 Sorter_Backend_Migration/
   ├─ 📁 Applications/
   │  ├─ nodejs-installer.exe
   │  ├─ postgresql-18-installer.exe
   │  ├─ vscode-installer.exe (optional)
   │  └─ postman-installer.exe (optional)
   │
   ├─ 📁 Code/
   │  ├─ sorter_backend/ (entire folder)
   │  └─ .env (backup)
   │
   ├─ 📁 Database/
   │  ├─ backup_sorter_db.sql (DATABASE DUMP)
   │  └─ postgresql_config_backup/ (entire PostgreSQL folder)
   │
   └─ 📄 MIGRATION_CHECKLIST.txt (this file)

================================================

## QUICK VERIFICATION AFTER SETUP

Run these commands to verify everything works:

1. Check Node.js:
   node --version
   npm --version

2. Check PostgreSQL:
   psql -U postgres -c "SELECT version();"

3. Check Database:
   psql -U postgres -d sorter_db -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public';"

4. Check App Dependencies:
   cd C:\Users\YourUsername\sorter_backend
   npm list pg (should show version of postgresql)

5. Test Application:
   node src/app.js
   Should see: "Server running on port 3000"

================================================

## TROUBLESHOOTING COMMON ISSUES

❌ "Database system is in recovery mode"
→ Solution: In new laptop, PostgreSQL will start fresh (no recovery needed)

❌ "Module not found: pg"
→ Solution: Run "npm install" in sorter_backend folder

❌ "Port 3000 already in use"
→ Solution: Change PORT in .env file or kill process using it

❌ "Cannot connect to database"
→ Solution: 
   a) Check PostgreSQL is running: Get-Service postgresql-x64-18
   b) Verify password matches DB_PASSWORD in .env
   c) Restore database dump: psql -U postgres < backup_sorter_db.sql

================================================

## FINAL SUMMARY - WHAT TO BACKUP NOW:

✅ DO THIS ON CURRENT LAPTOP RIGHT NOW:

1. Database dump:
   pg_dump -U postgres -h localhost sorter_db > backup_sorter_db.sql

2. Create backup folder structure in Google Drive:
   📁 Sorter_Backend_Backup/

3. Upload these files:
   - sorter_backend/ (entire folder)
   - .env file
   - backup_sorter_db.sql (CRITICAL!)
   - postgresql/ folder (C:\Program Files\PostgreSQL\18)
   - app.js or main entry point

4. Download & store installers:
   - Node.js LTS (from nodejs.org)
   - PostgreSQL 18 (from postgresql.org)
   - VS Code (from code.visualstudio.com)

================================================

That's it! You're ready to migrate! 🚀
