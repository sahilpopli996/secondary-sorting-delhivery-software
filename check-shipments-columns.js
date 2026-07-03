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
    const result = await pool.query('SELECT * FROM shipments WHERE wbn = $1', ['1490836685056515']);
    const record = result.rows[0];
    console.log('Columns with "scan":', Object.keys(record).filter(k => k.toLowerCase().includes('scan')));
    console.log('\nAll column names:');
    console.log(Object.keys(record));
    
    if (record.scan_count !== undefined) {
      console.log('\n!!! FOUND scan_count in shipments table:', record.scan_count);
    }
    
    process.exit(0);
  } catch(e) { 
    console.error('Error:', e.message); 
    process.exit(1); 
  }
})();
