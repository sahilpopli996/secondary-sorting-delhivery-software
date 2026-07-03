const db = require('../src/config/db');

(async () => {
  try {
    await db.query('TRUNCATE setup_ptl_plan RESTART IDENTITY CASCADE;');
    console.log('TRUNCATED');
    process.exit(0);
  } catch (err) {
    console.error('ERROR', err.message || err);
    process.exit(2);
  }
})();
