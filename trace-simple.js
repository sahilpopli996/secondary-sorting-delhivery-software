const db = require('./src/config/db');

(async () => {
  try {
    console.log('\n=== TRACING BAG 3 AND 8 SHIPMENTS ===\n');

    // Step 1: Check shipments for bag 3
    console.log('--- SHIPMENTS FOR BAG 3 ---');
    const bag3 = await db.query('SELECT wbn, chute_id, mot, cn FROM shipments WHERE chute_id = $1 ORDER BY created_at DESC LIMIT 5', ['0003']);
    if (bag3.rows.length > 0) {
      console.log('✅ Found ' + bag3.rows.length + ' shipments for bag 3:');
      console.table(bag3.rows);
    } else {
      console.log('❌ NO shipments found for bag 3!');
    }

    // Step 2: Check shipments for bag 8
    console.log('\n--- SHIPMENTS FOR BAG 8 ---');
    const bag8 = await db.query('SELECT wbn, chute_id, mot, cn FROM shipments WHERE chute_id = $1 ORDER BY created_at DESC LIMIT 5', ['0008']);
    if (bag8.rows.length > 0) {
      console.log('✅ Found ' + bag8.rows.length + ' shipments for bag 8:');
      console.table(bag8.rows);
    } else {
      console.log('❌ NO shipments found for bag 8!');
    }

    // Step 3: Check if chute_scan_history table exists and has data
    console.log('\n--- CHECKING CHUTE SCAN HISTORY TABLE ---');
    try {
      const scanHistory = await db.query('SELECT * FROM chute_scan_history WHERE chute_id IN ($1, $2) LIMIT 10', ['0003', '0008']);
      if (scanHistory.rows.length > 0) {
        console.log('✅ Found scan history:');
        console.table(scanHistory.rows);
      } else {
        console.log('⚠️  No scan history found for bags 3 and 8');
      }
    } catch (e) {
      console.log('⚠️  chute_scan_history table might not exist');
    }

    // Step 4: Check total shipments count
    console.log('\n--- TOTAL SHIPMENTS BY CHUTE ---');
    const totals = await db.query(`
      SELECT chute_id, COUNT(*) as count 
      FROM shipments 
      WHERE chute_id IN ($1, $2)
      GROUP BY chute_id
    `, ['0003', '0008']);
    console.table(totals.rows);

    console.log('\n=== ANALYSIS COMPLETE ===\n');
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
