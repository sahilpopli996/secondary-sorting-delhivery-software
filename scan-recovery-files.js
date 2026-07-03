const fs = require('fs');
const path = require('path');

const dataDir = 'C:\\Program Files\\PostgreSQL\\18\\data';

console.log('🔍 Scanning PostgreSQL data directory for recovery files...\n');

try {
  const files = fs.readdirSync(dataDir);
  console.log(`Found ${files.length} items in data directory`);
  
  // Look for recovery-related files
  const recoveryFiles = files.filter(f => 
    f.includes('signal') || 
    f.includes('lock') || 
    f.includes('pid') ||
    f.includes('conf') ||
    f.includes('recovery') ||
    f.includes('backup')
  );
  
  console.log('\nRecovery-related files:');
  recoveryFiles.forEach(f => {
    try {
      const stat = fs.statSync(path.join(dataDir, f));
      console.log(`  ✓ ${f} (${stat.size} bytes, modified: ${stat.mtime})`);
    } catch(e) {
      console.log(`  ? ${f} (cannot stat)`);
    }
  });
  
  if (recoveryFiles.length === 0) {
    console.log('  (no recovery files found)');
  }
  
  // List all .signal files
  console.log('\nAll signal files:');
  const signals = files.filter(f => f.endsWith('.signal'));
  if (signals.length > 0) {
    signals.forEach(s => console.log(`  - ${s}`));
  } else {
    console.log('  (none)');
  }
  
  // Check for WAL files that might need recovery
  console.log('\nWAL segment status:');
  const pgWal = path.join(dataDir, 'pg_wal');
  try {
    const walFiles = fs.readdirSync(pgWal);
    console.log(`  Found ${walFiles.length} WAL files`);
    const recentWal = walFiles.slice(-3);
    console.log('  Recent WAL files:');
    recentWal.forEach(w => console.log(`    - ${w}`));
  } catch(e) {
    console.log('  Could not read pg_wal directory:', e.message);
  }
  
} catch (e) {
  console.error('❌ Error:', e.message);
  if (e.code === 'EACCES') {
    console.log('\n⚠️  Permission denied - cannot access PostgreSQL data directory');
    console.log('This confirms the recovery mode is protected by Windows permissions');
  }
}
