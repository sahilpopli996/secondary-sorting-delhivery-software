const db = require('./src/db');

(async () => {
  try {
    const result = await db.query(
      `SELECT 
        s.wbn, 
        s.chute_id, 
        p.awb_count,
        h.scan_count,
        h.light_color
      FROM shipments s
      LEFT JOIN ptl_ids p ON s.chute_id = p.ptl_id
      LEFT JOIN chute_scan_history h ON s.wbn = h.wbn
      WHERE s.wbn = '1490836685056515'
      ORDER BY h.scanned_at DESC
      LIMIT 1`
    );
    console.log('Shipment Data:', JSON.stringify(result.rows, null, 2));
    process.exit(0);
  } catch(e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();
