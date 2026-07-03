const db = require('./src/config/db');

(async () => {
  const result = await db.query(
    "SELECT column_name FROM information_schema.columns WHERE table_name = 'shipments' ORDER BY ordinal_position"
  );
  
  console.log('Shipments table columns:');
  result.rows.forEach(r => console.log('  -', r.column_name));
  process.exit(0);
})().catch(e => {console.error(e); process.exit(1);});
