const db = require('./src/config/db');

(async () => {
  const r = await db.query(
    "SELECT column_name FROM information_schema.columns WHERE table_name = 'chute_scan_history' ORDER BY ordinal_position"
  );
  console.log('chute_scan_history columns:');
  r.rows.forEach(x => console.log('  -', x.column_name));
  process.exit();
})().catch(e => {console.error(e); process.exit(1);});
