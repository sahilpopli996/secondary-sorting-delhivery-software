const db = require('./src/config/db');
const { resolveChuteIdFromConfig } = require('./src/services/shipmentService');

(async () => {
  try {
    const scannedWbn = '1490836680977265';
    
    console.log('\n=== Testing Chute Resolution for Scanned WBN ===\n');
    
    // Get the shipment from DB
    const result = await db.query(
      'SELECT id, wbn, chute_id, cn, mot, cl, st, rcn FROM shipments WHERE wbn = $1',
      [scannedWbn]
    );
    
    if (result.rows.length === 0) {
      console.log('❌ Shipment not found');
      process.exit(1);
    }
    
    const shipment = result.rows[0];
    
    console.log('📋 Shipment found:');
    console.log('  WBN:', shipment.wbn);
    console.log('  Database Chute ID:', shipment.chute_id || 'NULL');
    console.log('  NDC (CN):', shipment.cn);
    console.log('  Mode (MOT):', shipment.mot);
    console.log('  Client (CL):', shipment.cl);
    console.log('  Status (ST):', shipment.st);
    
    // Resolve chute using the config rules
    console.log('\n🔍 Resolving chute from config rules...');
    const resolvedChuteId = await resolveChuteIdFromConfig(shipment);
    
    if (resolvedChuteId) {
      console.log('✅ RESOLVED CHUTE:', resolvedChuteId);
      console.log('\n✅ SUCCESS: Scanner should now activate PTL', resolvedChuteId);
    } else {
      console.log('❌ Could not resolve chute');
    }
    
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
