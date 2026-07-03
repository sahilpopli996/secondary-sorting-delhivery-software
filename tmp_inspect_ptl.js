const pool = require('./src/config/db');
(async () => {
  try {
    const plan = await pool.query('SELECT id, station_id, chute_id, ptl_id FROM setup_ptl_plan ORDER BY id');
    console.log('setup_ptl_plan rows:');
    console.log(JSON.stringify(plan.rows, null, 2));
    const ptl = await pool.query('SELECT ptl_id, bag_code, station_id, created_at FROM ptl_ids ORDER BY ptl_id');
    console.log('ptl_ids rows:');
    console.log(JSON.stringify(ptl.rows, null, 2));
  } catch (e) {
    console.error(e);
    process.exit(1);
  } finally {
    await pool.end();
  }
})();
