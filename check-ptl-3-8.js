const db = require('./src/config/db');

(async () => {
  try {
    const result = await db.query(
      `SELECT id, ndc_code, mapped_ndc_code, mode, client, ptl_id 
       FROM setup_sortplan 
       WHERE ptl_id IN ('0003', '0008') 
       ORDER BY ptl_id, ndc_code;`
    );
    
    console.log('\n=== PTL 3 and PTL 8 Routing Rules ===\n');
    result.rows.forEach((row, idx) => {
      console.log(`[${idx + 1}] PTL ID: ${row.ptl_id}`);
      console.log(`    NDC Code: ${row.ndc_code}`);
      console.log(`    Mapped NDC: ${row.mapped_ndc_code}`);
      console.log(`    Mode: ${row.mode}, Client: ${row.client}`);
      console.log('');
    });
    
    console.log(`\nTotal rules for PTL 3 and 8: ${result.rows.length}`);
    
    const ptl3Count = result.rows.filter(r => r.ptl_id === '0003').length;
    const ptl8Count = result.rows.filter(r => r.ptl_id === '0008').length;
    
    console.log(`PTL 3 rules: ${ptl3Count}`);
    console.log(`PTL 8 rules: ${ptl8Count}`);
    
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
