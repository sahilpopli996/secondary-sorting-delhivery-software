const { Pool } = require('pg');

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'Sa@3734047',
  database: 'sorter_db'
});

(async () => {
  try {
    // Check exact data types and values
    const result = await pool.query(
      `SELECT ptl_id, awb_count, pg_typeof(ptl_id) as ptl_id_type, pg_typeof(awb_count) as awb_count_type 
       FROM ptl_ids 
       WHERE ptl_id = '0002'`
    );

    console.log('PTL IDs Data:', JSON.stringify(result.rows, null, 2));

    // Also check what happens with numeric casting
    const result2 = await pool.query(
      `SELECT ptl_id, awb_count, 
              ptl_id::text as ptl_id_text,
              ptl_id::integer as ptl_id_int
       FROM ptl_ids 
       WHERE ptl_id = '0002' OR ptl_id::integer = 2`
    );

    console.log('\nWith casting:', JSON.stringify(result2.rows, null, 2));

    process.exit(0);
  } catch(e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();
