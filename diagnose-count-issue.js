const db = require('./src/config/db');

async function diagnoseCountIssue() {
  try {
    const wbn = '1490836681977484';
    const chuteId = '0002';
    
    console.log('\n🔍 DIAGNOSING COUNT CONCATENATION ISSUE\n');
    
    // Check what's in the database right now
    console.log('📊 Current Database State:');
    
    // 1. Check shipments count
    const shipmentCountResult = await db.query(
      'SELECT COUNT(DISTINCT wbn) as total_shipments FROM shipments WHERE chute_id = $1',
      [chuteId]
    );
    const totalShipments = shipmentCountResult.rows[0]?.total_shipments;
    console.log(`  ✓ COUNT(DISTINCT wbn) FROM shipments WHERE chute_id = '${chuteId}': ${totalShipments}`);
    console.log(`    Type: ${typeof totalShipments}`);
    console.log(`    RAW: "${totalShipments}"`);
    
    // Convert to number as the fix should do
    const totalShipmentsAsNumber = Number(totalShipments || 0);
    console.log(`  ✓ After Number() conversion: ${totalShipmentsAsNumber}`);
    console.log(`    Type: ${typeof totalShipmentsAsNumber}`);
    
    // Calculate new count
    const newCount = totalShipmentsAsNumber + 1;
    console.log(`  ✓ newCount = ${totalShipmentsAsNumber} + 1 = ${newCount}`);
    console.log(`    Type: ${typeof newCount}`);
    
    // 2. Check what's actually in chute_scan_history
    const historyResult = await db.query(
      'SELECT * FROM chute_scan_history WHERE chute_id = $1 ORDER BY wbn',
      [chuteId]
    );
    console.log(`\n📋 Chute Scan History for ${chuteId}:`);
    console.log(`   Found ${historyResult.rows.length} records:`);
    for (const row of historyResult.rows) {
      console.log(`   - WBN: ${row.wbn}, Count: ${row.scan_count} (type: ${typeof row.scan_count})`);
    }
    
    // 3. Check this specific WBN
    console.log(`\n🎯 Specific WBN: ${wbn}`);
    const existingRecord = await db.query(
      'SELECT * FROM chute_scan_history WHERE chute_id = $1 AND wbn = $2',
      [chuteId, wbn]
    );
    if (existingRecord.rows.length > 0) {
      const record = existingRecord.rows[0];
      console.log(`  ✓ Already in history:`);
      console.log(`    Count: ${record.scan_count} (type: ${typeof record.scan_count})`);
      console.log(`    Color: ${record.light_color}`);
    } else {
      console.log(`  ✗ NOT in history yet`);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

diagnoseCountIssue();
