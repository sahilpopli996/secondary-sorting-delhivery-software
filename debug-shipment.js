require('dotenv').config();
const db = require('./src/config/db.js');

(async () => {
  try {
    console.log('\n========== DEBUGGING SHIPMENT 1490836678404964 ==========\n');

    // Search for the shipment
    const shipmentResult = await db.query(
      `SELECT wbn, chute_id, sorted, created_at FROM shipments WHERE wbn LIKE $1 OR id::text = $1`,
      ['%1490836678404964%']
    );

    console.log('Shipment Records Found:', shipmentResult.rows.length);
    if (shipmentResult.rows.length > 0) {
      console.log(JSON.stringify(shipmentResult.rows[0], null, 2));
    }

    // Get chute_scan_history for this shipment
    const scanHistoryResult = await db.query(
      `SELECT chute_id, wbn, scan_count, light_color, is_first_scan, scanned_at 
       FROM chute_scan_history 
       WHERE wbn LIKE $1 OR wbn = $2`,
      ['%1490836678404964%', '1490836678404964']
    );

    console.log('\nScan History Records:', scanHistoryResult.rows.length);
    scanHistoryResult.rows.forEach((row, i) => {
      console.log(`${i+1}. Chute: ${row.chute_id}, Scan Count: ${row.scan_count}, Color: ${row.light_color}`);
    });

    // Get PTL info for the chute
    if (shipmentResult.rows[0]?.chute_id) {
      const chuteId = shipmentResult.rows[0].chute_id;
      const ptlResult = await db.query(
        `SELECT ptl_id, awb_count, bag_code, destination FROM ptl_ids WHERE ptl_id = $1`,
        [chuteId]
      );

      console.log(`\nPTL Info for Chute ${chuteId}:`);
      if (ptlResult.rows.length > 0) {
        console.log(JSON.stringify(ptlResult.rows[0], null, 2));
      } else {
        console.log('❌ No PTL record found for this chute');
      }
    }

    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
})();
