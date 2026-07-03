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

  const ref = '1164116877791';

  try {
    const tablesRes = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    const tables = tablesRes.rows.map(r => r.table_name);

    for (const table of tables) {
      const colsRes = await pool.query(`
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = $1
        ORDER BY ordinal_position
      `, [table]);

      for (const col of colsRes.rows) {
        const { column_name, data_type } = col;
        const isTextLike = ['character varying', 'character', 'text'].includes(data_type);
        const isNumericLike = ['integer', 'bigint', 'numeric', 'double precision', 'real'].includes(data_type);

        if (!isTextLike && !isNumericLike) continue;

        let query;
        let params;
        if (isTextLike) {
          query = `SELECT * FROM ${table} WHERE ${column_name}::text = $1 LIMIT 5`;
          params = [ref];
        } else {
          query = `SELECT * FROM ${table} WHERE ${column_name}::text = $1 LIMIT 5`;
          params = [ref];
        }

        try {
          const res = await pool.query(query, params);
          if (res.rows.length) {
            console.log(`MATCH table=${table} column=${column_name}`);
            console.log(JSON.stringify(res.rows[0], null, 2));
          }
        } catch (err) {
          // ignore unsupported casts and continue
        }
      }
    }
  } catch (err) {
    console.error(err);
    process.exit(1);
  } finally {
    await pool.end();
  }
})();
