const { Pool } = require('pg');

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'Sa@3734047',
  database: 'sorter_db'
});

(async () => {
  try {
    // Get all recent scans and their chute_ids
    const result = await pool.query(
      `SELECT DISTINCT chute_id, COUNT(*) as scan_count 
       FROM chute_scan_history 
       WHERE scanned_at > NOW() - INTERVAL '1 hour'
       GROUP BY chute_id
       ORDER BY chute_id`
    );

    console.log('Recent chutes scanned:', JSON.stringify(result.rows, null, 2));

    // Check specific WBN
    const wbnResult = await pool.query(
      `SELECT id, chute_id, wbn, scan_count, light_color, scanned_at 
       FROM chute_scan_history 
       WHERE wbn = '1490836685056515'
       ORDER BY scanned_at DESC`
    );

    console.log('\nWBN 1490836685056515 history:', JSON.stringify(wbnResult.rows, null, 2));

    // Now check what the shipments table has
    const shipmentResult = await pool.query(
      `SELECT chute_id, wbn FROM shipments WHERE wbn = '1490836685056515'`
    );

    console.log('\nShipment record:', JSON.stringify(shipmentResult.rows, null, 2));

    process.exit(0);
  } catch(e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();
