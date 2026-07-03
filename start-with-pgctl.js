const { spawnSync } = require('child_process');
const path = require('path');

const pgctlPath = 'C:\\Program Files\\PostgreSQL\\18\\bin\\pg_ctl.exe';
const dataDir = 'C:\\Program Files\\PostgreSQL\\18\\data';

console.log('📊 PostgreSQL Service Status: STOPPED');
console.log('Attempting to start PostgreSQL server directly with pg_ctl...\n');

const result = spawnSync(pgctlPath, ['start', '-D', dataDir, '-l', path.join(dataDir, 'startup.log')], {
  encoding: 'utf8',
  timeout: 10000,
  stdio: 'pipe'
});

console.log('pg_ctl start command:');
console.log('  Status:', result.status === 0 ? '✅ Success' : `❌ Failed (code ${result.status})`);

if (result.stdout) {
  console.log('  stdout:', result.stdout.trim());
}
if (result.stderr) {
  console.log('  stderr:', result.stderr.trim());
}
if (result.error) {
  console.log('  error:', result.error.message);
}

console.log('\n⏳ Waiting 8 seconds for database to fully start...');
for (let i = 0; i < 8; i++) {
  require('child_process').execSync('timeout /t 1 /nobreak >nul 2>&1', { stdio: 'ignore' });
}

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
    process.exit(1);
  } else {
    console.log('✅ CONNECTION SUCCESSFUL!\n');
    
    client.query('SELECT NOW(), version()', (err, res) => {
      if (err) {
        console.error('Query failed:', err.message);
      } else {
        console.log('Database version:', res.rows[0].version.split(',')[0]);
        console.log('Current time:', res.rows[0].now);
        console.log('\n🎉 PostgreSQL is RUNNING and RESPONDING!');
      }
      client.end();
      process.exit(err ? 1 : 0);
    });
  }
});

setTimeout(() => {
  console.error('\n❌ Test timeout');
  process.exit(1);
}, 15000);
