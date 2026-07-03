const pool = require('./src/config/db');

(async () => {
  try {
    const res = await pool.query('SELECT ptl_id, bag_code, seal_number, sealed_at, awb_count, awb_list FROM ptl_ids WHERE ptl_id = $1', ['0001']);
    console.log('Sealed Bag Record:');
    console.log(JSON.stringify(res.rows[0], null, 2));
    process.exit(0);
  } catch (e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();
