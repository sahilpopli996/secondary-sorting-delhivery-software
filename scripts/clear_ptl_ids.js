const db = require('../src/config/db');

(async () => {
  try {
    await db.query('TRUNCATE ptl_ids RESTART IDENTITY CASCADE;');
    console.log('TRUNCATED ptl_ids');
    process.exit(0);
  } catch (err) {
    console.error('ERROR', err.message || err);
    process.exit(2);
  }
})();
