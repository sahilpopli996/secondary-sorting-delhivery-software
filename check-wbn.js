const db = require('./src/config/db');

(async () => {
  try {
    const wbn = '1490836681977484';
    
    // Check shipments for this WBN
    const shipmentRes = await db.query(
      'SELECT wbn, chute_id FROM shipments WHERE wbn = $1 LIMIT 20',
      [wbn]
    );
    
    console.log(`\n=== Shipments for WBN ${wbn} ===`);
    console.log(`Found ${shipmentRes.rows.length} shipments`);
    if (shipmentRes.rows.length > 0) {
      console.log(JSON.stringify(shipmentRes.rows, null, 2));
      
      // Get chute for this WBN
      const chuteId = shipmentRes.rows[0].chute_id;
      console.log(`\n=== Chute: ${chuteId} ===`);
      
      // Count all shipments in this chute
      const chuteCountRes = await db.query(
        'SELECT COUNT(*) as total_count FROM shipments WHERE chute_id = $1',
        [chuteId]
      );
      console.log(`Total shipments in chute ${chuteId}: ${chuteCountRes.rows[0].total_count}`);
    }
    
    process.exit(0);
  } catch(e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();
