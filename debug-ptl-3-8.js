const db = require('./src/config/db');

(async () => {
  try {
    console.log('\n=== PTL 0003 Rules ===');
    const ptl3 = await db.query('SELECT id, ndc_code, mapped_ndc_code, mode, client, ptl_id FROM setup_sortplan WHERE ptl_id = $1 ORDER BY id', ['0003']);
    console.table(ptl3.rows);

    console.log('\n=== PTL 0008 Rules ===');
    const ptl8 = await db.query('SELECT id, ndc_code, mapped_ndc_code, mode, client, ptl_id FROM setup_sortplan WHERE ptl_id = $1 ORDER BY id', ['0008']);
    console.table(ptl8.rows);

    // Check for duplicates within each PTL
    console.log('\n=== Checking for duplicates (same ndc_code/mapped_ndc_code with different IDs) ===');
    const duplicates = await db.query(`
      SELECT ndc_code, mapped_ndc_code, mode, client, COUNT(*) as count, STRING_AGG(id::text, ', ') as rule_ids
      FROM setup_sortplan 
      WHERE ptl_id IN ('0003', '0008')
      GROUP BY ndc_code, mapped_ndc_code, mode, client
      HAVING COUNT(*) > 1
    `);
    console.table(duplicates.rows);

    // Check if there are rules that could match bag 3 or bag 8 NDCs
    console.log('\n=== Checking for "ANY" rules that might match ===');
    const anyRules = await db.query(`
      SELECT id, ndc_code, mapped_ndc_code, mode, client, ptl_id
      FROM setup_sortplan 
      WHERE (ndc_code = 'ANY' OR mapped_ndc_code = 'ANY' OR mode = 'ANY' OR client = 'ANY')
      AND ptl_id IN ('0003', '0008')
      ORDER BY ptl_id, id
    `);
    console.table(anyRules.rows);

    process.exit(0);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
})();
