const db = require('./src/config/db');

async function verifyLogic() {
  try {
    // Check if tables exist
    const tables = await db.query(
      `SELECT table_name FROM information_schema.tables 
       WHERE table_name IN ('chute_scan_history', 'chute_totals')`
    );
    
    console.log('✅ Tables found:', tables.rows.map(r => r.table_name).join(', '));
    
    // Check current data
    const historyData = await db.query('SELECT * FROM chute_scan_history ORDER BY chute_id, scan_count');
    const totalData = await db.query('SELECT * FROM chute_totals ORDER BY chute_id');
    
    console.log('\n📊 Current chute_scan_history data:');
    if (historyData.rows.length === 0) {
      console.log('  (empty)');
    } else {
      historyData.rows.forEach(row => {
        console.log(`  Chute ${row.chute_id}, WBN: ${row.wbn}, Count: ${row.scan_count}, Color: ${row.light_color}`);
      });
    }
    
    console.log('\n📊 Current chute_totals data:');
    if (totalData.rows.length === 0) {
      console.log('  (empty)');
    } else {
      totalData.rows.forEach(row => {
        console.log(`  Chute ${row.chute_id}: total_scans = ${row.total_scans}`);
      });
    }
    
    console.log('\n✅ Database verification complete');
    process.exit(0);
  } catch(err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

verifyLogic();
