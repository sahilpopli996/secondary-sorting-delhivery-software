const { Pool } = require('pg');
require('dotenv').config();

(async () => {
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  try {
    const result = await pool.query(`
      WITH normalized AS (
        SELECT
          chute_id,
          CASE
            WHEN chute_id ~ '^\\d+$' THEN
              'D' || (
                CASE
                  WHEN LENGTH(REGEXP_REPLACE(chute_id, '^0+', '')) >= 3 THEN REGEXP_REPLACE(chute_id, '^0+', '')
                  WHEN chute_id = '0000' THEN '000'
                  ELSE LPAD(REGEXP_REPLACE(chute_id, '^0+', ''), 3, '0')
                END
              )
            ELSE chute_id
          END AS new_chute_id
        FROM setup_sortplan
      )
      UPDATE setup_sortplan s
      SET chute_id = n.new_chute_id
      FROM normalized n
      WHERE s.chute_id = n.chute_id
        AND s.chute_id <> n.new_chute_id;
    `);

    console.log(`✅ Updated ${result.rowCount} rows in setup_sortplan.`);

    const sample = await pool.query(
      "SELECT chute_id FROM setup_sortplan WHERE chute_id LIKE 'D%' ORDER BY chute_id LIMIT 20"
    );
    console.log('Sample converted chute_id values:', sample.rows.map(r => r.chute_id));
  } catch (err) {
    console.error('❌ Failed to update setup_sortplan chute_id values:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
})();
