const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// Create a PowerShell script to elevate
const psScript = `
$ErrorActionPreference = 'Stop'
Write-Host "🔧 PostgreSQL Recovery - Running with Admin Privileges" -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Green

Write-Host "[Step 1] Stopping PostgreSQL service..."
Stop-Service -Name postgresql-x64-18 -Force -NoWait -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

Write-Host "[Step 2] Starting PostgreSQL service..."
Start-Service -Name postgresql-x64-18 -ErrorAction SilentlyContinue
Start-Sleep -Seconds 5

Write-Host "[Step 3] Testing database connection..."
$connected = $false
try {
    & node -e @"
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
    console.error('Connection failed:', err.message);
  } else {
    console.log('✅ Database connected successfully!');
    client.end();
  }
});
"@
    $connected = $true
} catch {
    Write-Host "Connection test error: $_" -ForegroundColor Yellow
}

if (-not $connected) {
    Write-Host "[Step 4] Attempting pg_ctl promote..."
    & "C:\\Program Files\\PostgreSQL\\18\\bin\\pg_ctl" -D "C:\\Program Files\\PostgreSQL\\18\\data" promote -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 3
    Write-Host "[Step 5] Final test..."
    & node -e @"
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
    console.error('Still failed:', err.message);
  } else {
    console.log('✅ Database recovered!');
    client.end();
  }
});
"@
}

Write-Host "Done!" -ForegroundColor Green
`;

const scriptPath = path.join(__dirname, 'elevate-fix.ps1');
fs.writeFileSync(scriptPath, psScript, 'utf8');

console.log('📝 Created elevation script:', scriptPath);
console.log('\n🚀 Launching admin PowerShell...\n');

const result = spawnSync('powershell', [
  '-NoProfile',
  '-Command',
  `Start-Process powershell -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File "${scriptPath}"' -Verb RunAs -Wait`
], {
  encoding: 'utf8',
  stdio: 'inherit'
});

console.log('\n✅ Admin process completed.');
console.log('\nCleaning up temporary files...');
try {
  fs.unlinkSync(scriptPath);
  console.log('Cleaned up elevation script.');
} catch(e) {
  console.log('Note: Could not delete script file (may need manual cleanup)');
}
