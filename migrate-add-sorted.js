const pool = require('./src/config/db');

async function migrate() {
  try {
    console.log('⏳ Adding sorted and sorted_at columns to shipments...');

    await pool.query(`
      ALTER TABLE shipments
      ADD COLUMN IF NOT EXISTS sorted BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS sorted_at TIMESTAMP NULL;
    `);

    await pool.query(`
      UPDATE shipments
      SET sorted = TRUE,
          sorted_at = NOW()
      WHERE chute_id IS NOT NULL
        AND TRIM(chute_id) <> ''
        AND (sorted = FALSE OR sorted_at IS NULL);
    `);

    console.log('✅ Columns added and existing chute-assigned shipments stamped.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  }
}

migrate();
