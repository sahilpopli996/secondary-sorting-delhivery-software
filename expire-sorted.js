const pool = require('./src/config/db');

async function expireSorted() {
  try {
    console.log('⏳ Expiring sorted flags older than 12 hours...');
    const result = await pool.query(`
      UPDATE shipments
      SET sorted = FALSE
      WHERE sorted = TRUE
        AND sorted_at <= NOW() - INTERVAL '12 hours'
      RETURNING id, wbn, sorted_at;
    `);

    console.log(`✅ Expired ${result.rowCount} records.`);
    if (result.rowCount > 0) console.table(result.rows);
    process.exit(0);
  } catch (err) {
    console.error('❌ Expiry job failed:', err.message);
    process.exit(1);
  }
}

expireSorted();
