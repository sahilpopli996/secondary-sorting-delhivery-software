const { Pool } = require('pg');

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'Sa@3734047',
  database: 'sorter_db'
});

const axios = require('axios');

(async () => {
  try {
    console.log('=== BCA FEATURE TEST ===\n');

    // Step 1: Get current time in HHMM format
    const now = new Date();
    const currentHHMM = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
    console.log(`✅ Current time: ${now.toISOString()}`);
    console.log(`✅ Current time (HHMM): ${currentHHMM}\n`);

    // Step 2: Set cutoff time to current time + 1 minute for testing
    const testChute = '0002';
    const cutoffTimes = `${currentHHMM};0730;1330;1830`;
    
    await pool.query(
      `UPDATE setup_sortplan SET ptl_cutoff_time = $1 WHERE ptl_id = $2`,
      [cutoffTimes, testChute]
    );
    console.log(`✅ Updated chute ${testChute} cutoff times to: ${cutoffTimes}\n`);

    // Step 3: Ensure PTL has shipments (awb_count > 0)
    await pool.query(
      `UPDATE ptl_ids SET awb_count = 5, awb_list = $1 WHERE ptl_id = $2`,
      [['1490836685056515', '1490836685056516', '1490836685056517', '1490836685056518', '1490836685056519'], testChute]
    );
    console.log(`✅ Set PTL ${testChute} awb_count = 5\n`);

    // Step 4: Reset BCA state
    await pool.query(
      `UPDATE ptl_ids SET is_cutoff_triggered = FALSE, cutoff_triggered_at = NULL WHERE ptl_id = $1`,
      [testChute]
    );
    console.log(`✅ Reset BCA state for chute ${testChute}\n`);

    // Step 5: Scan a shipment to trigger BCA
    console.log('📤 Testing API scan...');
    const scanResponse = await axios.post(
      'http://localhost:3000/api/shipments',
      {
        barcodes: ['1490836685056515'],
        scanStartTime: Date.now()
      },
      {
        headers: { 'Content-Type': 'application/json' }
      }
    );

    const result = scanResponse.data;
    console.log(`\n📥 API Response:`);
    console.log(`   light_color: ${result.light_color}`);
    console.log(`   scan_count: ${result.scan_count}`);
    console.log(`   is_bca_event: ${result.is_bca_event}`);
    console.log(`   bca_temporary_display: ${result.bca_temporary_display}`);
    console.log(`   bca_revert_after_ms: ${result.bca_revert_after_ms}\n`);

    // Step 6: Verify BCA state in database
    const bcaCheck = await pool.query(
      `SELECT ptl_id, awb_count, is_cutoff_triggered, cutoff_triggered_at FROM ptl_ids WHERE ptl_id = $1`,
      [testChute]
    );
    
    const ptlData = bcaCheck.rows[0];
    console.log(`📊 PTL State in Database:`);
    console.log(`   ptl_id: ${ptlData.ptl_id}`);
    console.log(`   awb_count: ${ptlData.awb_count}`);
    console.log(`   is_cutoff_triggered: ${ptlData.is_cutoff_triggered}`);
    console.log(`   cutoff_triggered_at: ${ptlData.cutoff_triggered_at}\n`);

    // Step 7: Test bag closing
    console.log('🔐 Testing bag close (BCA reset)...');
    const bagCloseResponse = await axios.post(
      'http://localhost:3000/bags/close',
      {
        bagCode: 'D0002',
        sealNumber: 'SEAL-' + Date.now(),
        operator: 'TEST'
      },
      {
        headers: { 'Content-Type': 'application/json' }
      }
    );

    console.log(`✅ Bag closed successfully`);
    console.log(`   awb_count after close: ${bagCloseResponse.data.data.awb_count}\n`);

    // Step 8: Verify BCA is cleared
    const bcaCheckAfter = await pool.query(
      `SELECT ptl_id, awb_count, is_cutoff_triggered, cutoff_triggered_at FROM ptl_ids WHERE ptl_id = $1`,
      [testChute]
    );
    
    const ptlDataAfter = bcaCheckAfter.rows[0];
    console.log(`📊 PTL State After Closing:`);
    console.log(`   is_cutoff_triggered: ${ptlDataAfter.is_cutoff_triggered}`);
    console.log(`   cutoff_triggered_at: ${ptlDataAfter.cutoff_triggered_at}`);
    console.log(`   awb_count: ${ptlDataAfter.awb_count}\n`);

    console.log('✅ BCA FEATURE TEST COMPLETED\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (error.response?.data) {
      console.error('Response:', error.response.data);
    }
    process.exit(1);
  }
})();
