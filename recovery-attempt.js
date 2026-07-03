const { execSync } = require('child_process');
const path = require('path');

console.log('🔧 Attempting PostgreSQL recovery without admin...\n');

const dataDir = 'C:\\Program Files\\PostgreSQL\\18\\data';
const binDir = 'C:\\Program Files\\PostgreSQL\\18\\bin';

// Try multiple recovery approaches
const approaches = [
  {
    name: 'pg_ctl restart (with -m immediate)',
    cmd: `"${path.join(binDir, 'pg_ctl')}" -D "${dataDir}" restart -m immediate`
  },
  {
    name: 'pg_ctl stop (force)',
    cmd: `"${path.join(binDir, 'pg_ctl')}" -D "${dataDir}" stop -m immediate`
  }
];

for (const approach of approaches) {
  try {
    console.log(`[Attempt] ${approach.name}...`);
    const result = execSync(approach.cmd, {
      encoding: 'utf8',
      stdio: 'pipe',
      shell: true,
      timeout: 5000
    });
    console.log(`✅ ${approach.name} - Success`);
    if (result) console.log('  Output:', result.trim());
    break;
  } catch (e) {
    console.log(`❌ ${approach.name} - Failed:`, e.message.split('\n')[0]);
  }
}

console.log('\n⏳ Waiting for database to stabilize...');
for (let i = 0; i < 8; i++) {
  execSync('timeout /t 1 /nobreak >nul 2>&1');
  
  try {
    const pg = require('pg');
    const client = new pg.Client({
      host: 'localhost',
      port: 5432,
      user: 'postgres',
      password: 'Sa@3734047',
      database: 'postgres'
    });
    
    client.connect((err) => {
      if (!err) {
        console.log(`✅ [${i+1}s] Database connected!`);
        client.end();
        process.exit(0);
      }
    });
    
    // Give it a moment to connect
    await new Promise(resolve => setTimeout(resolve, 1000));
  } catch (e) {
    // Continue waiting
  }
}

console.log('❌ Still in recovery mode after recovery attempts.');
process.exit(1);
