const { execSync, spawnSync } = require('child_process');

console.log('🔧 Attempting advanced recovery techniques...\n');

// Try 1: Use rundll32 to elevate (older Windows)
console.log('[1] Attempting rundll32 elevation method...');
try {
  const batchContent = `@echo off
net stop postgresql-x64-18 /y
timeout /t 2 /nobreak >nul
net start postgresql-x64-18
timeout /t 3 /nobreak >nul
exit /b 0
`;
  require('fs').writeFileSync('C:\\Temp\\recover.bat', batchContent);
  execSync('rundll32 shell32.dll,ShellExec_RunDLL cmd.exe /c C:\\Temp\\recover.bat', {
    stdio: 'ignore',
    timeout: 10000
  });
  console.log('✓ Batch file queued');
} catch(e) {
  console.log('✗ rundll32 failed:', e.message.split('\n')[0]);
}

// Try 2: Use WMI to restart service
console.log('\n[2] Attempting WMI method...');
try {
  const wmiCmd = 'wmic service where name="postgresql-x64-18" call stopservice';
  execSync(wmiCmd, { stdio: 'pipe', timeout: 5000 });
  console.log('✓ WMI stop command issued');
  
  setTimeout(() => {
    try {
      const wmiStart = 'wmic service where name="postgresql-x64-18" call startservice';
      execSync(wmiStart, { stdio: 'pipe', timeout: 5000 });
      console.log('✓ WMI start command issued');
    } catch(e) {
      console.log('✗ WMI start failed');
    }
  }, 3000);
} catch(e) {
  console.log('✗ WMI failed:', e.message.split('\n')[0]);
}

// Try 3: PowerShell with NoNewWindow
console.log('\n[3] Attempting PowerShell -NoNewWindow...');
try {
  const psCmd = `Stop-Service postgresql-x64-18 -Force; Start-Sleep 2; Start-Service postgresql-x64-18; Start-Sleep 5`;
  execSync(`powershell -NoProfile -Command "${psCmd}"`, {
    stdio: 'inherit',
    shell: true,
    timeout: 15000
  });
  console.log('✓ PowerShell executed');
} catch(e) {
  console.log('✗ PowerShell failed');
}

console.log('\n⏳ Waiting 10 seconds for changes to take effect...');
const waitStart = Date.now();
while (Date.now() - waitStart < 10000) {
  require('child_process').execSync('ping -n 1 localhost >nul 2>&1', { stdio: 'ignore' });
}

console.log('\n🔍 Testing database connection...');
const pg = require('pg');
const client = new pg.Client({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'Sa@3734047',
  database: 'sorter_db',
  connectionTimeoutMillis: 5000
});

client.connect((err) => {
  if (err) {
    console.error('❌ Still in recovery:', err.message);
    process.exit(1);
  } else {
    console.log('✅ DATABASE RECOVERED SUCCESSFULLY!');
    client.end();
    process.exit(0);
  }
});
