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
    // Check if the WBN exists in shipments table
    const result = await pool.query(
      `SELECT wbn, chute_id FROM shipments WHERE wbn = '1490836685056515'`
    );

    console.log('Shipment exists:', result.rows.length > 0);
    console.log('Shipment data:', JSON.stringify(result.rows, null, 2));

    // Check if WBN was already scanned to the same chute
    const scanCheck = await pool.query(
      `SELECT chute_id, wbn FROM chute_scan_history 
       WHERE chute_id = '0002' AND wbn = '1490836685056515'`
    );

    console.log('Previous scan to same chute:', scanCheck.rows.length > 0);
    console.log('Scan records:', JSON.stringify(scanCheck.rows, null, 2));

    process.exit(0);
  } catch(e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();
