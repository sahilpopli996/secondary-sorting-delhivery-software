const pool = require('./src/config/db');

(async () => {
  try {
    const result = await pool.query('SELECT COUNT(*) as count FROM setup_sortplan');
    console.log('\n📊 setup_sortplan table row count:', result.rows[0].count);
    
    const rulesResult = await pool.query('SELECT id, ndc_code, mapped_ndc_code, mode, client, ptl_id FROM setup_sortplan LIMIT 5');
    if (rulesResult.rows.length > 0) {
      console.log('\nFirst 5 rules:');
      rulesResult.rows.forEach((row, idx) => {
        console.log(`  [${idx+1}] NDC: ${row.ndc_code}, Mapped: ${row.mapped_ndc_code}, Mode: ${row.mode}, Client: ${row.client} → PTL: ${row.ptl_id}`);
      });
    } else {
      console.log('❌ No rules found in setup_sortplan table!');
    }
    process.exit(0);
  } catch (e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();
