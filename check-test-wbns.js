const db = require('./src/config/db');

(async () => {
  try {
    const res = await db.query(`
      SELECT wbn, chute_id, sorted FROM shipments 
      WHERE wbn ~ '^TEST'
      ORDER BY id DESC
    `);
    console.log('Test shipments in database:');
    console.log(res.rows);
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})();
