const db = require('./src/config/db');

(async () => {
  try {
    // Check for duplicates within each PTL
    console.log('\n\n===== CHECKING FOR DUPLICATE RULES =====\n');
    const duplicates = await db.query(`
      SELECT ndc_code, mapped_ndc_code, mode, client, COUNT(*) as count, STRING_AGG(id::text, ', ') as rule_ids, STRING_AGG(ptl_id, ', ') as ptl_ids
      FROM setup_sortplan 
      WHERE ptl_id IN ('0003', '0008')
      GROUP BY ndc_code, mapped_ndc_code, mode, client
      HAVING COUNT(*) > 1
    `);
    
    if (duplicates.rows.length > 0) {
      console.log('⚠️  DUPLICATE RULES FOUND:\n');
      console.table(duplicates.rows);
    } else {
      console.log('✅ NO DUPLICATES FOUND for PTL 0003 and 0008\n');
    }

    // Check if there are multiple rules that could match the SAME shipment
    console.log('\n\n===== CHECKING FOR CONFLICTING RULES (same NDC but different PTL) =====\n');
    const conflicts = await db.query(`
      SELECT ndc_code, mapped_ndc_code, mode, client, COUNT(DISTINCT ptl_id) as ptl_count, STRING_AGG(DISTINCT ptl_id, ', ') as ptl_ids
      FROM setup_sortplan
      WHERE ptl_id IN ('0003', '0008')
      GROUP BY ndc_code, mapped_ndc_code, mode, client
      HAVING COUNT(DISTINCT ptl_id) > 1
    `);
    
    if (conflicts.rows.length > 0) {
      console.log('⚠️  CONFLICTING RULES FOUND (same NDC, different PTLs):\n');
      console.table(conflicts.rows);
    } else {
      console.log('✅ NO CONFLICTING RULES FOUND\n');
    }

    process.exit(0);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
})();
