const db = require('./src/config/db');

(async () => {
  const res = await db.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'shipments'
    ORDER BY ordinal_position
  `);
  console.log('Shipments table columns:');
  console.log(res.rows);
  process.exit(0);
})();
