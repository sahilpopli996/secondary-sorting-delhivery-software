const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

console.log('🚀 Using Windows Task Scheduler to start PostgreSQL...\n');

// Create a simple batch file
const batchPath = path.join(__dirname, 'start-postgres-task.bat');
const batchContent = `@echo off
REM Start PostgreSQL service
net start postgresql-x64-18
REM Wait for startup
timeout /t 5 /nobreak >nul
REM Done
exit /b 0
`;

fs.writeFileSync(batchPath, batchContent, 'utf8');
console.log('Created batch file:', batchPath);

try {
  // Create a scheduled task that runs immediately with system privileges
  console.log('\nCreating scheduled task...');
  
  const taskName = 'PostgreSQL_StartupTask_' + Date.now();
  const createTaskCmd = `schtasks /create /tn "${taskName}" /tr "${batchPath}" /sc once /st 00:00 /ru SYSTEM /f`;
  
  console.log('Executing:', createTaskCmd);
  execSync(createTaskCmd, { stdio: 'inherit' });
  
  console.log('\nRunning scheduled task...');
  const runTaskCmd = `schtasks /run /tn "${taskName}"`;
  execSync(runTaskCmd, { stdio: 'inherit' });
  
  console.log('\n⏳ Waiting for task to complete (10 seconds)...');
  require('child_process').execSync('timeout /t 10 /nobreak >nul', { stdio: 'ignore' });
  
  console.log('\nDeleting scheduled task...');
  const deleteTaskCmd = `schtasks /delete /tn "${taskName}" /f`;
  execSync(deleteTaskCmd, { stdio: 'ignore' });
  
  console.log('\n🔍 Testing database connection...');
  const pg = require('pg');
  const client = new pg.Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'Sa@3734047',
    database: 'sorter_db',
    connectionTimeoutMillis: 10000
  });
  
  client.connect((err) => {
    if (err) {
      console.error('❌ Connection failed:', err.message);
      
      // Cleanup
      try { fs.unlinkSync(batchPath); } catch(e) {}
      process.exit(1);
    } else {
      console.log('✅ DATABASE ONLINE!\n');
      client.query('SELECT NOW()', (e, res) => {
        console.log('Server time:', res.rows[0].now);
        console.log('\n🎉 PostgreSQL recovery SUCCESSFUL!');
        client.end();
        try { fs.unlinkSync(batchPath); } catch(e) {}
        process.exit(0);
      });
    }
  });
  
  setTimeout(() => {
    try { fs.unlinkSync(batchPath); } catch(e) {}
    process.exit(1);
  }, 15000);
  
} catch(e) {
  console.error('❌ Error:', e.message);
  try { fs.unlinkSync(batchPath); } catch(e2) {}
  process.exit(1);
}
