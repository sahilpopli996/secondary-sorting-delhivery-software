const { execSync } = require('child_process');
const path = require('path');

const dataDir = path.join('C:', 'Program Files', 'PostgreSQL', '18', 'data');
const pgctlPath = path.join('C:', 'Program Files', 'PostgreSQL', '18', 'bin', 'pg_ctl');

console.log('Attempting to restart PostgreSQL...');
console.log(`pg_ctl path: ${pgctlPath}`);
console.log(`Data dir: ${dataDir}`);

try {
  console.log('\n[1] Attempting restart...');
  const result = execSync(`"${pgctlPath}" -D "${dataDir}" restart -w`, {
    encoding: 'utf8',
    stdio: 'pipe'
  });
  console.log('✅ Restart successful:\n', result);
} catch(e) {
  console.error('❌ Restart failed:', e.message);
  
  if (e.stdout) console.error('stdout:', e.stdout.toString());
  if (e.stderr) console.error('stderr:', e.stderr.toString());
  
  console.log('\n[2] Attempting promote (end recovery)...');
  try {
    const promoteResult = execSync(`"${pgctlPath}" -D "${dataDir}" promote`, {
      encoding: 'utf8',
      stdio: 'pipe'
    });
    console.log('✅ Promote successful:\n', promoteResult);
  } catch(e2) {
    console.error('❌ Promote also failed:', e2.message);
  }
}

// Test connection after
console.log('\n[3] Testing connection...');
setTimeout(() => {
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
      console.error('❌ Connection test failed:', err.message);
      process.exit(1);
    } else {
      console.log('✅ PostgreSQL connection successful!');
      client.end();
      process.exit(0);
    }
  });
}, 3000);
