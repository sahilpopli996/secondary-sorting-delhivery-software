const db = require('./src/config/db');

(async () => {
  try {
    console.log('\n=== VERIFICATION: Testing routing after fix ===\n');

    // Clear config cache by querying fresh data
    const freshRules = await db.query(`
      SELECT id, ndc_code, mapped_ndc_code, mode, client, ptl_id 
      FROM setup_sortplan 
      WHERE ndc_code = 'Ludhiana_GillRoad_D (Punjab)'
      AND mode = 'ANY'
      AND client = 'ANY'
      ORDER BY id;
    `);

    console.log(`Rules for Ludhiana_GillRoad_D (Punjab) with ANY mode:\n`);
    
    if (freshRules.rows.length === 0) {
      console.log('❌ No rules found!');
    } else {
      freshRules.rows.forEach((row, idx) => {
        console.log(`[${idx + 1}] ID: ${row.id} → PTL: ${row.ptl_id}`);
      });
      
      const uniquePtls = [...new Set(freshRules.rows.map(r => r.ptl_id))];
      if (uniquePtls.length === 1) {
        console.log(`\n✅ SUCCESS: Only one PTL (${uniquePtls[0]}) for this NDC!`);
      } else {
        console.log(`\n⚠️  Still multiple PTLs: ${uniquePtls.join(', ')}`);
      }
    }

    // Check remaining conflicts
    console.log('\n=== Checking remaining conflicts ===\n');
    
    const conflicts = await db.query(`
      SELECT ndc_code, mode, client, COUNT(DISTINCT ptl_id) as ptl_count, STRING_AGG(DISTINCT ptl_id, ', ') as ptl_ids
      FROM setup_sortplan
      GROUP BY ndc_code, mode, client
      HAVING COUNT(DISTINCT ptl_id) > 1
      ORDER BY ndc_code;
    `);

    if (conflicts.rows.length === 0) {
      console.log('✅ No conflicting rules found!');
    } else {
      console.log(`Found ${conflicts.rows.length} conflicting rules:\n`);
      conflicts.rows.slice(0, 10).forEach((row, idx) => {
        console.log(`[${idx + 1}] ${row.ndc_code} | ${row.mode} | ${row.client}`);
        console.log(`    Routes to: ${row.ptl_ids}`);
      });
    }

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
