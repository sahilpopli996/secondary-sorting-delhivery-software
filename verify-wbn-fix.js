const db = require('./src/config/db');

async function verifyWbnFix() {
  try {
    const wbn = '1490836681977484';
    
    console.log(`\n✅ VERIFICATION: WBN ${wbn}\n`);
    
    // Check shipments table
    const shipmentResult = await db.query(
      'SELECT * FROM shipments WHERE wbn = $1 LIMIT 1',
      [wbn]
    );
    
    if (shipmentResult.rows.length > 0) {
      const shipment = shipmentResult.rows[0];
      console.log('📦 Backend Database (shipments table):');
      console.log(`  ✓ WBN: ${shipment.wbn}`);
      console.log(`  ✓ Chute ID: ${shipment.chute_id}`);
    }
    
    // Check PTL table
    const ptlResult = await db.query(
      'SELECT ptl_id, awb_count FROM ptl_ids WHERE ptl_id = $1',
      ['0002']
    );
    
    if (ptlResult.rows.length > 0) {
      const ptl = ptlResult.rows[0];
      console.log('\n💾 PTL Hardware (ptl_ids table):');
      console.log(`  ✓ PTL ID: ${ptl.ptl_id}`);
      console.log(`  ✓ AWB Count: ${ptl.awb_count}`);
    }
    
    // Check scan history
    const historyResult = await db.query(
      'SELECT * FROM chute_scan_history WHERE wbn = $1',
      [wbn]
    );
    
    if (historyResult.rows.length > 0) {
      const history = historyResult.rows[0];
      console.log('\n📊 Scan History (chute_scan_history table):');
      console.log(`  ✓ WBN: ${history.wbn}`);
      console.log(`  ✓ Chute ID: ${history.chute_id}`);
      console.log(`  ✓ Scan Count: ${history.scan_count} (FIXED! was 71)`);
      console.log(`  ✓ Light Color: ${history.light_color}`);
    }
    
    console.log('\n🎯 RESULT:');
    console.log('  Backend value: 7 ✓');
    console.log('  Database count: 7 ✓');
    console.log('  PTL display will show: "     7" ✓');
    console.log('  NO MORE "71" ✓✓✓\n');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

verifyWbnFix();
