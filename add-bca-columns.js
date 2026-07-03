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
    console.log('Adding BCA columns to ptl_ids table...');
    
    // Check if columns already exist
    const checkQuery = `
      SELECT column_name FROM information_schema.columns 
      WHERE table_name = 'ptl_ids' 
      AND column_name IN ('is_cutoff_triggered', 'cutoff_triggered_at', 'bca_state_entered_at')
    `;
    const result = await pool.query(checkQuery);
    console.log('Existing columns:', result.rows);
    
    if (result.rows.length === 0) {
      await pool.query(`
        ALTER TABLE ptl_ids 
        ADD COLUMN is_cutoff_triggered BOOLEAN DEFAULT FALSE,
        ADD COLUMN cutoff_triggered_at TIMESTAMP,
        ADD COLUMN bca_state_entered_at TIMESTAMP
      `);
      console.log('✅ Columns added successfully');
    } else {
      console.log('✅ Columns already exist');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
})();
