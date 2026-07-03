const db = require('./src/config/db');

(async () => {
  try {
    // Get all NDC codes
    const allRules = await db.query(`
      SELECT ndc_code, mapped_ndc_code, mode, client, ptl_id 
      FROM setup_sortplan 
      ORDER BY ndc_code, mode, client;
    `);

    // Find duplicate NDCs that route to different PTLs
    const ndcMap = {};
    allRules.rows.forEach(row => {
      const key = `${row.ndc_code}|${row.mode}|${row.client}`;
      if (!ndcMap[key]) {
        ndcMap[key] = [];
      }
      ndcMap[key].push(row.ptl_id);
    });

    console.log('\n=== CONFLICTING ROUTING RULES ===\n');
    console.log('NDC rules routing to MULTIPLE PTLs:\n');

    let conflicts = 0;
    Object.entries(ndcMap).forEach(([key, ptlIds]) => {
      const uniquePtls = [...new Set(ptlIds)];
      if (uniquePtls.length > 1) {
        conflicts++;
        const [ndc, mode, client] = key.split('|');
        console.log(`[${conflicts}] NDC: ${ndc}`);
        console.log(`    Mode: ${mode}, Client: ${client}`);
        console.log(`    Routes to PTLs: ${uniquePtls.sort().join(', ')}`);
        if (uniquePtls.includes('0003') && uniquePtls.includes('0008')) {
          console.log('    ⚠️  BOTH PTL 3 AND 8!');
        }
        console.log('');
      }
    });

    console.log(`\nTotal conflicting rules: ${conflicts}`);

    // Now specifically check rules for PTL 3 and PTL 8
    console.log('\n=== SPECIFIC CHECK: ANY ===\n');
    
    const anyRules = await db.query(`
      SELECT DISTINCT ndc_code, mode, ptl_id 
      FROM setup_sortplan 
      WHERE ndc_code = 'ANY' OR mode = 'ANY' OR client = 'ANY'
      ORDER BY ndc_code, mode, ptl_id;
    `);

    console.log(`Found ${anyRules.rows.length} rules with wildcard ANY`);
    if (anyRules.rows.length > 0) {
      console.log('\nWildcard rules:');
      anyRules.rows.slice(0, 20).forEach(row => {
        console.log(`  ${row.ndc_code} | ${row.mode} → ${row.ptl_id}`);
      });
    }

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
