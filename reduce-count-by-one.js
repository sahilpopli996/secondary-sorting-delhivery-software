const db = require('./src/config/db');

async function reduceCountByOne() {
  try {
    console.log('\n🔧 Reducing scan_count by 1 for affected records\n');
    
    // Get all records with scan_count > current chute shipment count
    const result = await db.query(`
      SELECT h.chute_id, h.wbn, h.scan_count,
             (SELECT COUNT(DISTINCT wbn) FROM shipments WHERE chute_id = h.chute_id) as actual_count
      FROM chute_scan_history h
      ORDER BY h.chute_id, h.wbn
    `);
    
    let fixedCount = 0;
    
    for (const row of result.rows) {
      const actualCount = Number(row.actual_count);
      const savedCount = Number(row.scan_count);
      
      // If saved count is 1 more than actual count, reduce it by 1
      if (savedCount === actualCount + 1) {
        const correctedCount = savedCount - 1;
        console.log(`  Chute ${row.chute_id}: WBN ${row.wbn} → ${savedCount} → ${correctedCount}`);
        
        await db.query(
          'UPDATE chute_scan_history SET scan_count = $1 WHERE chute_id = $2 AND wbn = $3',
          [correctedCount, row.chute_id, row.wbn]
        );
        
        fixedCount++;
        console.log(`    ✅ Updated`);
      }
    }
    
    console.log(`\n✅ Fixed ${fixedCount} records\n`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

reduceCountByOne();
