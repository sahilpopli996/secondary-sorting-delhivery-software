const { spawnSync } = require('child_process');
const path = require('path');

const dataDir = 'C:\\Program Files\\PostgreSQL\\18\\data';
const pgctlPath = 'C:\\Program Files\\PostgreSQL\\18\\bin\\pg_ctl.exe';

console.log('🔧 Attempting pg_ctl promote (end recovery)...');

const result = spawnSync(pgctlPath, ['-D', dataDir, 'promote'], {
  encoding: 'utf8',
  timeout: 5000,
  stdio: 'pipe'
});

if (result.error) {
  console.error('❌ Error:', result.error.message);
} else if (result.status === 0) {
  console.log('✅ Command executed successfully');
  console.log(result.stdout || '(no output)');
} else {
  console.error('❌ pg_ctl returned status:', result.status);
  if (result.stdout) console.error('stdout:', result.stdout);
  if (result.stderr) console.error('stderr:', result.stderr);
}

console.log('\n⏳ Waiting 3 seconds for database to stabilize...');
setTimeout(() => {
  console.log('Testing database connection...');
  const pg = require('pg');
  const client = new pg.Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'Sa@3734047',
    database: 'postgres'
  });
  
  client.connect((err) => {
    if (err) {
      console.error('❌ Connection failed:', err.message);
    } else {
      console.log('✅ Database connected successfully!');
      client.end();
    }
  });
}, 3000);
