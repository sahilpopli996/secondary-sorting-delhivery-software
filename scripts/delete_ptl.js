const pool = require('../src/config/db');

(async () => {
  try {
    const res = await pool.query('DELETE FROM ptl_ids WHERE ptl_id = $1', ['CHUTE-01']);
    console.log('Deleted rows count:', res.rowCount);
    process.exit(0);
  } catch (err) {
    console.error('Delete error:', err.message);
    process.exit(1);
  }
})();
