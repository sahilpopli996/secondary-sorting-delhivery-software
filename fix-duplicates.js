const db = require('./src/config/db');

const normalizeText = (value) =>
  String(value ?? "")
    .normalize("NFKC")
    .replace(/\uFEFF/g, "")
    .replace(/[^a-z0-9]+/gi, "")
    .toLowerCase();

(async () => {
  try {
    const allRules = await db.query(`
      SELECT id, ndc_code, mapped_ndc_code, mode, client, ptl_id 
      FROM setup_sortplan 
      ORDER BY id ASC;
    `);

    console.log('\n=== FINDING DUPLICATE RULES (same NDC + Mode but different PTL) ===\n');

    // Group by NDC + Mode + Client
    const groupMap = {};
    allRules.rows.forEach(row => {
      const ndcKey = `${row.ndc_code}|${row.mode}|${row.client}`;
      if (!groupMap[ndcKey]) {
        groupMap[ndcKey] = [];
      }
      groupMap[ndcKey].push({
        id: row.id,
        ndc_code: row.ndc_code,
        mode: row.mode,
        client: row.client,
        ptl_id: row.ptl_id
      });
    });

    let duplicateCount = 0;
    const rulesToDelete = [];

    Object.entries(groupMap).forEach(([key, rules]) => {
      // Find unique PTLs
      const uniquePtls = [...new Set(rules.map(r => r.ptl_id))];
      
      if (uniquePtls.length > 1) {
        duplicateCount++;
        const [ndc, mode, client] = key.split('|');
        
        console.log(`[${duplicateCount}] Duplicate rule found:`);
        console.log(`    NDC: ${ndc}`);
        console.log(`    Mode: ${mode}, Client: ${client}`);
        console.log(`    Routes to multiple PTLs: ${uniquePtls.join(', ')}`);
        
        // Keep the first one, mark others for deletion
        rules.forEach((rule, idx) => {
          if (idx > 0) {
            console.log(`    ❌ DELETE ID ${rule.id}: Routes to PTL ${rule.ptl_id} (DUPLICATE)`);
            rulesToDelete.push(rule.id);
          } else {
            console.log(`    ✅ KEEP   ID ${rule.id}: Routes to PTL ${rule.ptl_id} (PRIMARY)`);
          }
        });
        console.log('');
      }
    });

    console.log(`\nFound ${duplicateCount} duplicate rule sets (${rulesToDelete.length} rules to delete)\n`);

    if (rulesToDelete.length > 0) {
      console.log('=== DELETION QUERY ===\n');
      console.log(`DELETE FROM setup_sortplan WHERE id IN (${rulesToDelete.join(', ')});\n`);
      
      console.log('Running deletion...');
      const result = await db.query(
        `DELETE FROM setup_sortplan WHERE id = ANY($1);`,
        [rulesToDelete]
      );
      
      console.log(`✅ Deleted ${result.rowCount} duplicate rules\n`);
    }

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
