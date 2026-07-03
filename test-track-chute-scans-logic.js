const { Pool } = require('pg');

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'Sa@3734047',
  database: 'sorter_db'
});

(async () => {
  try {
    const wbn = '1490836685056515';
    const chuteId = '0002';
    
    console.log('Testing trackChuteScans logic:');
    console.log('WBN:', wbn);
    console.log('ChuteId:', chuteId);
    
    // Step 1: Query ptl_ids
    const ptlResult = await pool.query(
      "SELECT awb_count FROM ptl_ids WHERE ptl_id = $1",
      [chuteId]
    );
    
    console.log('PTL Result:', JSON.stringify(ptlResult.rows));
    
    const awbCount = Number(ptlResult.rows[0]?.awb_count || 1);
    console.log('AWB Count:', awbCount);
    
    // Step 2: Check existing record
    const existingRecord = await pool.query(
      "SELECT * FROM chute_scan_history WHERE chute_id = $1 AND wbn = $2",
      [chuteId, wbn]
    );
    
    console.log('Existing Record found:', existingRecord.rows.length > 0);
    console.log('Existing Record:', JSON.stringify(existingRecord.rows[0], null, 2));
    
    // If existing record, what would be returned?
    if (existingRecord.rows.length > 0) {
      const returnValue = {
        isFirstScan: false,
        lightColor: existingRecord.rows[0].light_color,
        count: awbCount,
      };
      console.log('\nReturn value from trackChuteScans:');
      console.log(JSON.stringify(returnValue, null, 2));
    }

    process.exit(0);
  } catch(e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();
