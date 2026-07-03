const db = require('./src/config/db');
const axios = require('axios');

const TEST_WBN = '47073310689883';

async function testWithDatabase() {
  try {
    console.log('\n' + '='.repeat(70));
    console.log('📊 DATABASE MONITORING TEST - WBN: ' + TEST_WBN);
    console.log('='.repeat(70));
    
    // 1. Check if WBN exists BEFORE
    console.log('\n📍 BEFORE SCAN:');
    const beforeShipment = await db.query(
      'SELECT id, wbn, cn, mot, chute_id, payload, sorted FROM shipments WHERE wbn = $1',
      [TEST_WBN]
    );
    
    if (beforeShipment.rows.length > 0) {
      const s = beforeShipment.rows[0];
      console.log(`  ✅ WBN found in shipments table:`);
      console.log(`     ID: ${s.id}`);
      console.log(`     Chute: ${s.chute_id || 'NULL'}`);
      console.log(`     Sorted: ${s.sorted}`);
    } else {
      console.log(`  ❌ WBN NOT found in shipments table (will be added)`);
    }
    
    // Check ptl_ids if chute exists
    if (beforeShipment.rows.length > 0 && beforeShipment.rows[0].chute_id) {
      const ptlBefore = await db.query(
        'SELECT ptl_id, awb_count FROM ptl_ids WHERE ptl_id = $1',
        [beforeShipment.rows[0].chute_id]
      );
      if (ptlBefore.rows.length > 0) {
        console.log(`  📍 PTL (Chute ${beforeShipment.rows[0].chute_id}):`);
        console.log(`     AWB Count: ${ptlBefore.rows[0].awb_count}`);
      }
    }
    
    // 2. CALL THE ENDPOINT
    console.log('\n🔴 SCANNING...');
    console.log(`  Calling: POST /api/shipments`);
    console.log(`  Body: { barcodes: ["${TEST_WBN}"], scanStartTime: ${Date.now()} }`);
    
    const response = await axios.post('http://localhost:3000/api/shipments', {
      barcodes: [TEST_WBN],
      scanStartTime: Date.now()
    });
    
    const result = response.data;
    console.log(`\n✅ Response received:`);
    console.log(`   Success: ${result.success}`);
    console.log(`   Chute ID: ${result.chute_id}`);
    console.log(`   Light Color: ${result.light_color}`);
    console.log(`   Scan Count: ${result.scan_count}`);
    console.log(`   Status: ${result.status}`);
    
    // Wait a moment for database to update
    await new Promise(r => setTimeout(r, 500));
    
    // 3. Check database AFTER
    console.log('\n📍 AFTER SCAN:');
    const afterShipment = await db.query(
      'SELECT id, wbn, cn, mot, chute_id, payload, sorted, created_at, updated_at FROM shipments WHERE wbn = $1',
      [TEST_WBN]
    );
    
    if (afterShipment.rows.length > 0) {
      const s = afterShipment.rows[0];
      console.log(`  ✅ WBN in shipments table:`);
      console.log(`     ID: ${s.id}`);
      console.log(`     CN (NDC): ${s.cn}`);
      console.log(`     MOT (Mode): ${s.mot}`);
      console.log(`     Chute: ${s.chute_id || 'NULL'}`);
      console.log(`     Sorted: ${s.sorted}`);
      console.log(`     Created: ${s.created_at}`);
      console.log(`     Updated: ${s.updated_at}`);
      console.log(`     Payload Keys: ${s.payload ? Object.keys(s.payload).join(', ') : 'NULL'}`);
      
      // Check chute_scan_history
      const history = await db.query(
        'SELECT * FROM chute_scan_history WHERE wbn = $1 ORDER BY scanned_at DESC LIMIT 1',
        [TEST_WBN]
      );
      if (history.rows.length > 0) {
        const h = history.rows[0];
        console.log(`\n  📋 Chute Scan History:`);
        console.log(`     Chute: ${h.chute_id}`);
        console.log(`     Scan Count: ${h.scan_count}`);
        console.log(`     Light Color: ${h.light_color}`);
        console.log(`     Is First Scan: ${h.is_first_scan}`);
      }
      
      // Check PTL IDS table
      if (s.chute_id) {
        const ptlAfter = await db.query(
          'SELECT ptl_id, awb_count, is_cutoff_triggered FROM ptl_ids WHERE ptl_id = $1',
          [s.chute_id]
        );
        if (ptlAfter.rows.length > 0) {
          console.log(`\n  🎯 PTL (Chute ${s.chute_id}):`);
          console.log(`     AWB Count: ${ptlAfter.rows[0].awb_count}`);
          console.log(`     Cutoff Triggered: ${ptlAfter.rows[0].is_cutoff_triggered}`);
        }
      }
    } else {
      console.log(`  ❌ WBN NOT found in shipments table after scan!`);
    }
    
    console.log('\n' + '='.repeat(70));
    console.log('✅ TEST COMPLETE');
    console.log('='.repeat(70) + '\n');
    
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    if (error.response) {
      console.error('Response:', error.response.data);
    }
    process.exit(1);
  }
}

testWithDatabase();
