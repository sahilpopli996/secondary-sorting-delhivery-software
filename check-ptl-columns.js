const db = require('./src/config/db');

(async () => {
  const result = await db.query(
    "SELECT column_name FROM information_schema.columns WHERE table_name = 'ptl_ids' ORDER BY ordinal_position"
  );
  
  console.log('ptl_ids table columns:');
  result.rows.forEach(r => console.log('  -', r.column_name));
  process.exit(0);
})().catch(e => {console.error(e); process.exit(1);});
