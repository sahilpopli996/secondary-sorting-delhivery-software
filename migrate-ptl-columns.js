const pool = require('./src/config/db');

async function migrate() {
  try {
    console.log('Running PTL columns migration...');

    await pool.query(`ALTER TABLE ptl_ids ADD COLUMN IF NOT EXISTS first_drop TIMESTAMP NULL;`);
    await pool.query(`ALTER TABLE ptl_ids ADD COLUMN IF NOT EXISTS sealed_at TIMESTAMP NULL;`);
    await pool.query(`ALTER TABLE ptl_ids ADD COLUMN IF NOT EXISTS seal_number VARCHAR(100) NULL;`);
    await pool.query(`ALTER TABLE ptl_ids ADD COLUMN IF NOT EXISTS destination VARCHAR(100) NULL;`);
    await pool.query(`ALTER TABLE ptl_ids ADD COLUMN IF NOT EXISTS awb_list TEXT[] NULL;`);
    await pool.query(`ALTER TABLE ptl_ids ADD COLUMN IF NOT EXISTS station_id VARCHAR(50) NULL;`);

    // Update existing rows with computed values
    await pool.query(`
      UPDATE ptl_ids SET
        first_drop = COALESCE(first_drop, (SELECT MIN(created_at) FROM shipments WHERE chute_id = ptl_ids.ptl_id)),
        destination = COALESCE(destination, (SELECT ndc_code FROM setup_sortplan WHERE chute_id = ptl_ids.ptl_id LIMIT 1)),
        awb_list = COALESCE(awb_list, (SELECT ARRAY_AGG(wbn) FROM shipments WHERE chute_id = ptl_ids.ptl_id AND wbn IS NOT NULL)),
        updated_at = NOW();
    `);

    console.log('Migration complete.');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  }
}

migrate();
