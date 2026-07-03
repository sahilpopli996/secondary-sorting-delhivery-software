const { Pool } = require('pg');
const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'Sa@3734047',
  database: 'sorter_db'
});

(async () => {
  const result = await pool.query("DELETE FROM chute_scan_history WHERE wbn = '1490836685056515'");
  console.log('Deleted:', result.rowCount, 'rows');
  process.exit(0);
})();
