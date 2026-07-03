const pool = require('./src/config/db');

async function main() {
  const res = await pool.query(`
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_name = 'shipments'
    ORDER BY ordinal_position;
  `);
  console.table(res.rows);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
