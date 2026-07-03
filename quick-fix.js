const db = require('./src/config/db.js');

db.query('SELECT version()').then(r => {
  console.log('DB Connected:', r.rows[0].version);
  
  db.query("UPDATE chute_scan_history SET scan_count = 3 WHERE wbn = '1490836678404964'").then(r => {
    console.log('Updated:', r.rowCount, 'rows');
    
    db.query("SELECT * FROM chute_scan_history WHERE wbn = '1490836678404964'").then(r => {
      console.log('Result:');
      console.log(r.rows[0]);
      process.exit(0);
    });
  });
}).catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
