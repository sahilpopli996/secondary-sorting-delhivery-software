const db = require('./src/config/db');

async function fixScanHistory() {
  try {
    console.log('\n🧹 Cleaning up incorrect scan_count values in database\n');
    
    // Get all records where scan_count has the string concatenation issue (ends with 1 and is odd length)
    const result = await db.query(`
      SELECT chute_id, wbn, scan_count 
      FROM chute_scan_history
      WHERE (
        (scan_count = 11 AND chute_id = '0001') OR
        (scan_count = 61 AND chute_id = '0006') OR
        (scan_count = 71 AND chute_id = '0002') OR
        (scan_count::TEXT LIKE '%1' AND LENGTH(scan_count::TEXT) = 2)
      )
      ORDER BY chute_id, wbn
      LIMIT 20
    `);
    
    console.log(`Found ${result.rows.length} potentially affected records:`);
    
    for (const row of result.rows) {
      const correctedCount = Math.floor(row.scan_count / 10);
      console.log(`  Chute ${row.chute_id}: WBN ${row.wbn} → ${row.scan_count} should be ${correctedCount}`);
      
      // Update the record with correct value
      if (correctedCount > 0) {
        await db.query(
          'UPDATE chute_scan_history SET scan_count = $1 WHERE chute_id = $2 AND wbn = $3',
          [correctedCount, row.chute_id, row.wbn]
        );
        console.log(`    ✅ Updated to ${correctedCount}`);
      }
    }
    
    console.log('\n✅ Database cleanup complete!\n');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

fixScanHistory();
