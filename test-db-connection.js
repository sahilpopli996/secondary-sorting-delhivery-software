const pg = require('pg');

console.log('🔍 Testing PostgreSQL database connection...\n');

const client = new pg.Client({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'Sa@3734047',
  database: 'sorter_db',
  connectionTimeoutMillis: 10000
});

console.log('Attempting connection to sorter_db...');

client.connect((err) => {
  if (err) {
    console.error('\n❌ Connection FAILED');
    console.error('Error:', err.message);
    console.error('\nDatabase is still in recovery mode - admin restart needed');
    process.exit(1);
  } else {
    console.log('✅ Connection SUCCESSFUL!\n');
    
    // Test a simple query
    console.log('Running health check query...');
    client.query('SELECT NOW() as current_time, version() as pg_version', (err, res) => {
      if (err) {
        console.error('❌ Query failed:', err.message);
        client.end();
        process.exit(1);
      } else {
        console.log('✅ Query successful!\n');
        console.log('Current time:', res.rows[0].current_time);
        console.log('PostgreSQL version:', res.rows[0].pg_version.split(',')[0]);
        
        // Count tables
        client.query('SELECT COUNT(*) as table_count FROM information_schema.tables WHERE table_schema = \'public\'', (err, res2) => {
          if (err) {
            console.error('Table count query error:', err.message);
          } else {
            console.log('Tables in public schema:', res2.rows[0].table_count);
          }
          console.log('\n🎉 Database is READY to use!');
          client.end();
          process.exit(0);
        });
      }
    });
  }
});

// Timeout after 15 seconds
setTimeout(() => {
  console.error('\n❌ Connection timeout - database not responding');
  client.end();
  process.exit(1);
}, 15000);
