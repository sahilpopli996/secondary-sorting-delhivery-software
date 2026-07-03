const db = require('./src/config/db');

async function checkWbnIssue() {
  try {
    const wbn = '1490836681977484';
    
    console.log(`\n🔍 Checking WBN: ${wbn}\n`);
    
    // Check shipments table
    const shipmentResult = await db.query(
      'SELECT * FROM shipments WHERE wbn = $1 LIMIT 1',
      [wbn]
    );
    
    if (shipmentResult.rows.length > 0) {
      const shipment = shipmentResult.rows[0];
      console.log('📦 Shipment found:');
      console.log('  All columns:', Object.keys(shipment));
      console.log(`  WBN: ${shipment.wbn}`);
      console.log(`  Chute ID: ${shipment.chute_id}`);
      
      if (shipment.chute_id) {
        // Check PTL table for this chute
        const ptlResult = await db.query(
          'SELECT ptl_id, awb_count FROM ptl_ids WHERE ptl_id = $1',
          [shipment.chute_id]
        );
        
        if (ptlResult.rows.length > 0) {
          const ptlRecord = ptlResult.rows[0];
          console.log('\n💡 PTL Record:');
          console.log(`  PTL ID: ${ptlRecord.ptl_id}`);
          console.log(`  AWB Count: ${ptlRecord.awb_count} (type: ${typeof ptlRecord.awb_count})`);
          console.log(`  AWB Count RAW: "${ptlRecord.awb_count}"`);
          console.log(`  AWB Count Length: ${String(ptlRecord.awb_count).length}`);
        }
      }
    } else {
      console.log('❌ WBN not found in shipments table');
    }
    
    // Check chute_scan_history
    const historyResult = await db.query(
      'SELECT * FROM chute_scan_history WHERE wbn = $1 LIMIT 1',
      [wbn]
    );
    
    if (historyResult.rows.length > 0) {
      const history = historyResult.rows[0];
      console.log('\n📊 Scan History:');
      console.log(`  WBN: ${history.wbn}`);
      console.log(`  Chute ID: ${history.chute_id}`);
      console.log(`  Scan Count: ${history.scan_count} (type: ${typeof history.scan_count})`);
      console.log(`  Scan Count RAW: "${history.scan_count}"`);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

checkWbnIssue();
