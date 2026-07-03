const db = require('./src/config/db');

(async () => {
  try {
    const ptl3Modes = await db.query('SELECT DISTINCT mode FROM setup_sortplan WHERE ptl_id = $1', ['0003']);
    const ptl8Modes = await db.query('SELECT DISTINCT mode FROM setup_sortplan WHERE ptl_id = $1', ['0008']);

    console.log('\nPTL 0003 Modes:');
    console.table(ptl3Modes.rows);

    console.log('\nPTL 0008 Modes:');
    console.table(ptl8Modes.rows);

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
