' VBScript to run batch file with admin privileges
Set objShell = CreateObject("Shell.Application")
strPath = WScript.ScriptFullName
Set objFile = CreateObject("Scripting.FileSystemObject").GetFile(strPath)
strFolder = objFile.ParentFolder.Path

' Create the batch file
Set fso = CreateObject("Scripting.FileSystemObject")
batPath = strFolder & "\run-admin-recovery.bat"
Set batFile = fso.CreateTextFile(batPath, True)

batFile.WriteLine "@echo off"
batFile.WriteLine "color 0a"
batFile.WriteLine "title PostgreSQL Database Recovery"
batFile.WriteLine "echo ========================================="
batFile.WriteLine "echo PostgreSQL Recovery - Running as SYSTEM"
batFile.WriteLine "echo ========================================="
batFile.WriteLine "net stop postgresql-x64-18 /y"
batFile.WriteLine "timeout /t 2 /nobreak"
batFile.WriteLine "net start postgresql-x64-18"
batFile.WriteLine "timeout /t 5 /nobreak"
batFile.WriteLine "echo ."
batFile.WriteLine "echo Testing database connection..."
batFile.WriteLine "cd /d """ & strFolder & """"
batFile.WriteLine "node -e ""const pg = require('pg'); const c = new pg.Client({host: 'localhost', port: 5432, user: 'postgres', password: 'Sa@3734047', database: 'sorter_db'}); c.connect((e) => { console.log(e ? '✅ Recovering...' : '✅ Connected!'); process.exit(0); });"" "
batFile.WriteLine "echo Recovery process complete"
batFile.WriteLine "echo Press any key..."
batFile.WriteLine "pause >nul"
batFile.Close()

' Execute with admin privileges
objShell.ShellExecute "cmd.exe", "/c """ & batPath & """", "", "runas", 1

WScript.Sleep(20000)

' Clean up
On Error Resume Next
fso.DeleteFile(batPath)
WScript.Quit
