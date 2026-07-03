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
    // Get the shipment's chute and check ptl_ids
    const shipmentResult = await pool.query(
      `SELECT chute_id FROM shipments WHERE wbn = '1490836685056515' LIMIT 1`
    );

    if (shipmentResult.rows.length === 0) {
      console.log('Shipment not found');
      process.exit(1);
    }

    const chuteId = shipmentResult.rows[0].chute_id;
    console.log('Chute ID:', chuteId);

    // Check ptl_ids for awb_count
    const ptlResult = await pool.query(
      `SELECT ptl_id, awb_count FROM ptl_ids WHERE ptl_id = $1`,
      [chuteId]
    );

    console.log('PTL IDs Result:', JSON.stringify(ptlResult.rows, null, 2));

    // Also check recent scan history
    const historyResult = await pool.query(
      `SELECT wbn, chute_id, scan_count, light_color, scanned_at FROM chute_scan_history 
       WHERE wbn = '1490836685056515' 
       ORDER BY scanned_at DESC LIMIT 3`
    );

    console.log('Scan History:', JSON.stringify(historyResult.rows, null, 2));

    process.exit(0);
  } catch(e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();
