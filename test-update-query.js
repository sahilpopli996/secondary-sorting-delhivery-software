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
    // Test the UPDATE query
    const updateResult = await pool.query(
      `UPDATE chute_scan_history 
       SET scanned_at = NOW(), scan_count = $3
       WHERE chute_id = $1 AND wbn = $2
       RETURNING *`,
      ['0002', '1490836685056515', 4]
    );

    console.log('Update result:', JSON.stringify(updateResult.rows, null, 2));

    // Verify it was updated
    const verifyResult = await pool.query(
      `SELECT wbn, chute_id, scan_count FROM chute_scan_history 
       WHERE wbn = '1490836685056515'`
    );

    console.log('Verification:', JSON.stringify(verifyResult.rows, null, 2));

    process.exit(0);
  } catch(e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();
