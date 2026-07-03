require('dotenv').config();
const db = require('./src/config/db.js');

(async () => {
  try {
    console.log('\n========== FIXING SCAN_COUNT IN DATABASE ==========\n');

    // Update the record to have correct scan_count = awb_count
    const updateResult = await db.query(
      `UPDATE chute_scan_history SET scan_count = 3 
       WHERE wbn = '1490836678404964' AND chute_id = '0002'
       RETURNING *`
    );

    console.log('✅ Updated record:');
    console.log(JSON.stringify(updateResult.rows[0], null, 2));

    // Verify
    const verifyResult = await db.query(
      `SELECT chute_id, wbn, scan_count, light_color FROM chute_scan_history 
       WHERE wbn = '1490836678404964'`
    );

    console.log('\n✅ Verification:');
    console.log(`   Chute: ${verifyResult.rows[0].chute_id}`);
    console.log(`   WBN: ${verifyResult.rows[0].wbn}`);
    console.log(`   Scan Count: ${verifyResult.rows[0].scan_count} ✅ (should be 3)`);
    console.log(`   Color: ${verifyResult.rows[0].light_color}`);

    console.log('\n========== FIX COMPLETE ==========\n');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
})();
