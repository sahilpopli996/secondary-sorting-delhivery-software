const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const pgDumpPath = 'C:\\Program Files\\PostgreSQL\\18\\bin\\pg_dump.exe';
const backupPath = path.join(__dirname, 'backup_sorter_db.sql');

console.log('📦 Creating PostgreSQL Database Backup...\n');
console.log('Database: sorter_db');
console.log('Output: backup_sorter_db.sql\n');

try {
  console.log('⏳ Dumping database (this may take a moment)...');
  
  // Use cmd.exe to run pg_dump with proper redirection
  const cmd = `"${pgDumpPath}" -U postgres -h localhost sorter_db > "${backupPath}"`;
  
  execSync(cmd, {
    stdio: 'pipe',
    shell: 'cmd.exe',
    timeout: 30000
  });
  
  // Check file was created
  const stats = fs.statSync(backupPath);
  const sizeKB = (stats.size / 1024).toFixed(2);
  
  console.log(`✅ Database backup created successfully!\n`);
  console.log(`File: ${backupPath}`);
  console.log(`Size: ${sizeKB} KB`);
  console.log(`Lines: ${fs.readFileSync(backupPath, 'utf8').split('\n').length}`);
  
  console.log('\n📋 Backup includes:');
  const content = fs.readFileSync(backupPath, 'utf8');
  
  // Count tables
  const createTableMatches = content.match(/CREATE TABLE/g);
  console.log(`   - ${createTableMatches ? createTableMatches.length : 0} tables`);
  
  // Count sequences
  const sequenceMatches = content.match(/CREATE SEQUENCE/g);
  console.log(`   - ${sequenceMatches ? sequenceMatches.length : 0} sequences`);
  
  // Count functions
  const funcMatches = content.match(/CREATE FUNCTION/g);
  console.log(`   - ${funcMatches ? funcMatches.length : 0} functions`);
  
  console.log('\n🚀 MIGRATION READY!');
  console.log('Files to upload to Google Drive:');
  console.log('  1. backup_sorter_db.sql ✅ (Ready)');
  console.log('  2. sorter_backend/ folder');
  console.log('  3. .env file');
  console.log('  4. PostgreSQL folder (C:\\Program Files\\PostgreSQL\\18)');
  
  process.exit(0);
  
} catch (e) {
  console.error('❌ Backup failed:', e.message);
  console.error('\nTroubleshooting:');
  console.error('- Make sure PostgreSQL is running');
  console.error('- Check that sorter_db database exists');
  console.error('- Verify user "postgres" can connect');
  process.exit(1);
}
