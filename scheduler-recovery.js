const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

console.log('📋 Creating Windows Task Scheduler task for database recovery...\n');

// Create the recovery script
const recoveryScript = `@echo off
echo Recovering PostgreSQL database...
net stop postgresql-x64-18 /y >nul 2>&1
timeout /t 2 /nobreak >nul
net start postgresql-x64-18 >nul 2>&1
timeout /t 5 /nobreak >nul
echo Recovery task completed
exit /b 0
`;

const scriptPath = path.join(__dirname, 'recovery-task.bat');
fs.writeFileSync(scriptPath, recoveryScript, 'utf8');

// Create the PowerShell command to register the task
const psCommand = `
$taskName = "PostgreSQL_Recovery_Task"
$action = New-ScheduledTaskAction -Execute "${scriptPath.replace(/\\/g, '\\\\')}"
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries

# Remove existing task if it exists
Unregister-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue -Confirm:$false

# Create and register new task
$task = New-ScheduledTask -Action $action -Principal $principal -Settings $settings
Register-ScheduledTask -TaskName $taskName -InputObject $task -Force

# Run the task
Start-ScheduledTask -TaskName $taskName
Start-Sleep -Seconds 10

# Verify it ran and clean up
Unregister-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue -Confirm:$false
Write-Host "✅ Task completed"
`;

console.log('Running elevated task creation...\n');

try {
  // Use PowerShell to create and run the task with elevation
  const result = execSync(`powershell -NoProfile -Command "Start-Process powershell -ArgumentList '-NoProfile -Command \\\"${psCommand.replace(/"/g, '\\"')}\\\"' -Verb RunAs -Wait"`, {
    encoding: 'utf8',
    stdio: 'pipe',
    timeout: 20000
  });
  console.log('Task execution output:', result);
} catch (e) {
  console.log('Task creation attempt completed (may have run in background)');
}

// Clean up script file
setTimeout(() => {
  try {
    fs.unlinkSync(scriptPath);
    console.log('\nCleaned up temporary files');
  } catch (e) {
    // Ignore cleanup errors
  }
}, 1000);

// Test connection after task completes
console.log('\n⏳ Waiting 12 seconds for task to complete...');
setTimeout(() => {
  console.log('\n🔍 Testing database connection...');
  const pg = require('pg');
  const client = new pg.Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'Sa@3734047',
    database: 'sorter_db'
  });
  
  client.connect((err) => {
    if (err) {
      console.error('❌ Still in recovery mode');
      process.exit(1);
    } else {
      console.log('✅ Database recovered successfully!');
      client.end();
      process.exit(0);
    }
  });
}, 12000);
