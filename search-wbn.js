const pool = require('./src/config/db');

(async () => {
  try {
    // Check sample shipment data
    console.log('\n📋 Last 3 shipments:');
    const result = await pool.query(
      'SELECT wbn, st, cn, rcn, chute_id, sorted FROM shipments ORDER BY created_at DESC LIMIT 3'
    );
    
    result.rows.forEach((row) => {
      console.log(`WBN: ${row.wbn}, ST: ${row.st}, CN: ${row.cn}, RCN: ${row.rcn}, Chute: ${row.chute_id}, Sorted: ${row.sorted}`);
    });

    // Search for the specific WBN
    console.log('\n📋 Searching for WBN 1490836668300000...');
    const search = await pool.query(
      'SELECT wbn, st, cn, rcn, chute_id, sorted, payload FROM shipments WHERE wbn = $1',
      ['1490836668300000']
    );
    
    if (search.rows.length > 0) {
      console.log('✅ Found:');
      console.log(JSON.stringify(search.rows[0], null, 2));
    } else {
      console.log('❌ WBN not found in shipments table');
      
      // Check if it was ever created with a different key
      console.log('\n📋 Checking all tables for any reference...');
      const tables = ['chute_scan_history', 'sealed_awb', 'preloaded_soft_data'];
      
      for (const table of tables) {
        try {
          const checkResult = await pool.query(
            `SELECT * FROM ${table} WHERE wbn = $1 OR wbn = $2 LIMIT 1`,
            ['1490836668300000', '149083666830']
          );
          if (checkResult.rows.length > 0) {
            console.log(`   ✅ Found in ${table}:`, checkResult.rows[0]);
          }
        } catch (e) {
          // Table might not have wbn column
        }
      }
    }

    process.exit(0);
  } catch (e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();
