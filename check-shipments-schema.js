const db = require('./src/config/db');

(async () => {
  try {
    console.log('Getting shipments table structure...');
    const res = await db.query('SELECT * FROM shipments LIMIT 1');
    
    console.log('\nColumn names:');
    console.log(res.fields.map(f => f.name));
    
    console.log('\nSample row:');
    if (res.rows.length > 0) {
      console.log(res.rows[0]);
    }
    
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
