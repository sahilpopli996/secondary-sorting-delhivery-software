const { handleScannedShipment } = require('./src/services/shipmentService');

async function testLogic() {
  try {
    console.log('Testing chute light logic...\n');
    
    // Get existing WBNs from database
    const db = require('./src/config/db');
    const existing = await db.query('SELECT DISTINCT wbn, chute_id FROM chute_scan_history LIMIT 1');
    
    if (existing.rows.length === 0) {
      console.log('No test data found. Testing with new shipment...');
      
      // Simulate scanning a new shipment
      const shipment1 = {
        wbn: '1234567890123',
        oid: 'ORD-1234567890123',
        cn: 'General Hub',
        pin: '000000',
        cl: 'Amazon',
        mot: 'E',
        st: 'UD',
        rcn: 'General Hub',
        chute_id: '0001'
      };
      
      console.log('Scan 1: WBN 1234567890123 to Chute 0001');
      const result1 = await handleScannedShipment(shipment1);
      console.log(`  Result: light_color=${result1.light_color}, scan_count=${result1.scan_count}`);
      
      // Rescan same WBN
      console.log('\nRescan 1: WBN 1234567890123 to Chute 0001 (should be same)');
      const result1b = await handleScannedShipment(shipment1);
      console.log(`  Result: light_color=${result1b.light_color}, scan_count=${result1b.scan_count}`);
      
      if (result1.light_color === result1b.light_color && result1.scan_count === result1b.scan_count) {
        console.log('  ✅ PASS: Same WBN returns same color/count');
      } else {
        console.log('  ❌ FAIL: Same WBN should return same color/count');
      }
      
    } else {
      const { wbn, chute_id } = existing.rows[0];
      console.log(`Found test data: WBN ${wbn} in Chute ${chute_id}`);
      
      // Test rescanning same WBN
      const shipment = {
        wbn: wbn,
        oid: `ORD-${wbn}`,
        cn: 'General Hub',
        pin: '000000',
        cl: 'Amazon',
        mot: 'E',
        st: 'UD',
        rcn: 'General Hub',
        chute_id: chute_id
      };
      
      console.log(`\nRescanning WBN ${wbn} to Chute ${chute_id}...`);
      const result = await handleScannedShipment(shipment);
      console.log(`  light_color=${result.light_color}, scan_count=${result.scan_count}`);
      
      // Check the database directly
      const record = await db.query(
        'SELECT light_color, scan_count FROM chute_scan_history WHERE chute_id = $1 AND wbn = $2',
        [chute_id, wbn]
      );
      
      if (record.rows.length > 0) {
        const dbRecord = record.rows[0];
        console.log(`  DB stored: light_color=${dbRecord.light_color}, scan_count=${dbRecord.scan_count}`);
        
        if (result.light_color === dbRecord.light_color && result.scan_count === dbRecord.scan_count) {
          console.log('  ✅ PASS: Returned values match database');
        } else {
          console.log('  ❌ FAIL: Mismatch between response and database');
        }
      }
    }
    
    console.log('\n✅ Test complete');
    process.exit(0);
  } catch(err) {
    console.error('❌ Error:', err.message);
    console.error(err);
    process.exit(1);
  }
}

testLogic();
