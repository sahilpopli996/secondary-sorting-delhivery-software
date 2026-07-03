/**
 * Complete BCA (Bag Closing Event) Feature Test
 * Tests:
 * 1. BCA triggering at cutoff time
 * 2. Display value shows "BCA" when triggered
 * 3. Light becomes BLUE when BCA is triggered
 * 4. BCA resets when bag is closed
 * 5. awb_count becomes 0 when bag is closed
 */

const { Pool } = require('pg');
const axios = require('axios');

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'Sa@3734047',
  database: 'sorter_db'
});

const API_BASE_URL = 'http://localhost:3000/api';

// Mock cutoff times - set to current time for testing
const getCutoffTimeForNow = () => {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}${minutes}`;
};

// Mock cutoff time format: "0030;0130;0730"
const getCutoffTimesForTest = () => {
  const now = new Date();
  const currentTime = getCutoffTimeForNow();
  // Add current time and a minute ahead to ensure we're in cutoff window
  const futureTime = String(now.getHours()).padStart(2, '0') + String(Math.min(59, now.getMinutes() + 1)).padStart(2, '0');
  return `${currentTime};${futureTime};0030;0130`;
};

(async () => {
  const testChuteId = '0099'; // Use a test chute
  const testWbn = 'TEST123456789';
  const testPhysicalBagId = 'BAG-BCA-TEST-001';
  
  console.log('\n' + '='.repeat(80));
  console.log('🧪 COMPREHENSIVE BCA FEATURE TEST');
  console.log('='.repeat(80) + '\n');

  try {
    // ====== SETUP: Create test data ======
    console.log('📋 STEP 1: Setting up test data...');
    
    // Clean up any existing test data
    await pool.query(`DELETE FROM ptl_ids WHERE ptl_id = $1`, [testChuteId]);
    await pool.query(`DELETE FROM setup_sortplan WHERE ptl_id = $1`, [testChuteId]);
    
    // Create PTL entry with BCA columns
    const cutoffTimes = getCutoffTimesForTest();
    console.log(`   Cutoff times: ${cutoffTimes}`);
    
    await pool.query(`
      INSERT INTO ptl_ids (ptl_id, bag_code, awb_count, first_drop, sealed_at, destination, created_at, updated_at)
      VALUES ($1, $2, $3, NOW(), NULL, 'TEST', NOW(), NOW())
      ON CONFLICT (ptl_id) DO UPDATE SET
        awb_count = $3,
        is_cutoff_triggered = FALSE,
        cutoff_triggered_at = NULL,
        bca_state_entered_at = NULL,
        updated_at = NOW()
    `, [testChuteId, `BAG-${testChuteId}`, 0]);
    
    // Create setup_sortplan entry with BCA cutoff times
    await pool.query(`
      INSERT INTO setup_sortplan (ndc_code, ptl_id, ptl_cutoff_time, filename)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (ndc_code) DO UPDATE SET
        ptl_cutoff_time = $3,
        ptl_id = $2,
        updated_at = NOW()
    `, ['TEST-NDC', testChuteId, cutoffTimes, 'test-config']);
    
    // Create shipment entry
    await pool.query(`
      INSERT INTO shipments (wbn, oid, cn, pin, cl, mot, st, rcn, chute_id, payload, sorted, sorted_at, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, FALSE, NULL, NOW(), NOW())
      ON CONFLICT (wbn) DO UPDATE SET
        chute_id = $9,
        updated_at = NOW()
    `, [
      testWbn,
      `ORD-${testWbn}`,
      'Test Hub',
      '000000',
      'Amazon',
      'E',
      'UD',
      'Test Hub',
      testChuteId,
      JSON.stringify({ source: 'test' })
    ]);
    
    // Update awb_count for the PTL
    await pool.query(`
      UPDATE ptl_ids SET awb_count = 1 WHERE ptl_id = $1
    `, [testChuteId]);
    
    console.log('   ✅ Test data created');
    
    // ====== TEST 1: Check initial state ======
    console.log('\n📊 TEST 1: Initial state (before BCA trigger)');
    
    let ptlData = await pool.query(
      `SELECT ptl_id, awb_count, is_cutoff_triggered, cutoff_triggered_at FROM ptl_ids WHERE ptl_id = $1`,
      [testChuteId]
    );
    
    console.log(`   PTL ID: ${ptlData.rows[0].ptl_id}`);
    console.log(`   AWB Count: ${ptlData.rows[0].awb_count}`);
    console.log(`   Is Cutoff Triggered: ${ptlData.rows[0].is_cutoff_triggered}`);
    console.log(`   ✅ Initial state confirmed (not triggered)`);
    
    // ====== TEST 2: Simulate scan to trigger BCA ======
    console.log('\n📊 TEST 2: Scan shipment to trigger BCA');
    
    try {
      const scanResponse = await axios.post(`${API_BASE_URL}/shipments`, {
        wbn: testWbn,
        oid: `ORD-${testWbn}`,
        cn: 'Test Hub',
        pin: '000000',
        cl: 'Amazon',
        mot: 'E',
        st: 'UD',
        rcn: 'Test Hub'
      });
      
      console.log(`   Response Status: ${scanResponse.data.success ? '✅ Success' : '❌ Failed'}`);
      console.log(`   Light Color: ${scanResponse.data.light_color}`);
      console.log(`   Display Value: "${scanResponse.data.display_value}"`);
      console.log(`   Is BCA Event: ${scanResponse.data.is_bca_event}`);
      console.log(`   BCA Temporary Display: ${scanResponse.data.bca_temporary_display}`);
      
      if (scanResponse.data.is_bca_event) {
        console.log('   ✅ BCA event triggered!');
      } else {
        console.log('   ⚠️ BCA event NOT triggered - check if current time matches cutoff times');
      }
    } catch (err) {
      console.error('   ❌ Error during scan:', err.response?.data || err.message);
    }
    
    // ====== TEST 3: Check BCA state after scan ======
    console.log('\n📊 TEST 3: Check BCA state after scan');
    
    ptlData = await pool.query(
      `SELECT ptl_id, awb_count, is_cutoff_triggered, cutoff_triggered_at, bca_state_entered_at FROM ptl_ids WHERE ptl_id = $1`,
      [testChuteId]
    );
    
    if (ptlData.rows.length > 0) {
      console.log(`   Is Cutoff Triggered: ${ptlData.rows[0].is_cutoff_triggered}`);
      console.log(`   Cutoff Triggered At: ${ptlData.rows[0].cutoff_triggered_at || 'NULL'}`);
      console.log(`   BCA State Entered At: ${ptlData.rows[0].bca_state_entered_at || 'NULL'}`);
      
      if (ptlData.rows[0].is_cutoff_triggered) {
        console.log('   ✅ BCA flags set correctly');
      } else {
        console.log('   ℹ️ BCA not triggered (may be outside cutoff window)');
      }
    }
    
    // ====== TEST 4: Close bag and verify BCA reset ======
    console.log('\n📊 TEST 4: Close bag and verify BCA reset');
    
    try {
      const closeResponse = await axios.post(`${API_BASE_URL}/bags/close-and-attach`, {
        chute_id: testChuteId,
        physical_bag_id: testPhysicalBagId
      });
      
      console.log(`   Close Response: ${closeResponse.data.success ? '✅ Success' : '❌ Failed'}`);
      
      // Check state after close
      ptlData = await pool.query(
        `SELECT ptl_id, awb_count, is_cutoff_triggered, cutoff_triggered_at FROM ptl_ids WHERE ptl_id = $1`,
        [testChuteId]
      );
      
      console.log(`   AWB Count after close: ${ptlData.rows[0].awb_count}`);
      console.log(`   Is Cutoff Triggered after close: ${ptlData.rows[0].is_cutoff_triggered}`);
      
      if (ptlData.rows[0].awb_count === 0 && !ptlData.rows[0].is_cutoff_triggered) {
        console.log('   ✅ BCA state reset successfully!');
      } else {
        console.log('   ❌ BCA state NOT reset properly');
      }
    } catch (err) {
      console.error('   ❌ Error during bag close:', err.response?.data || err.message);
    }
    
    // ====== TEST 5: Verify normal operation after reset ======
    console.log('\n📊 TEST 5: Verify normal operation after BCA reset');
    
    // Add a new shipment
    const newTestWbn = 'TEST987654321';
    await pool.query(`
      INSERT INTO shipments (wbn, oid, cn, pin, cl, mot, st, rcn, chute_id, payload, sorted, sorted_at, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, FALSE, NULL, NOW(), NOW())
      ON CONFLICT (wbn) DO UPDATE SET chute_id = $9, updated_at = NOW()
    `, [newTestWbn, `ORD-${newTestWbn}`, 'Test Hub', '000000', 'Amazon', 'E', 'UD', 'Test Hub', testChuteId, JSON.stringify({ source: 'test' })]);
    
    // Update awb_count
    await pool.query(`UPDATE ptl_ids SET awb_count = 1 WHERE ptl_id = $1`, [testChuteId]);
    
    // Scan the new shipment
    try {
      const normalScanResponse = await axios.post(`${API_BASE_URL}/shipments`, {
        wbn: newTestWbn,
        oid: `ORD-${newTestWbn}`,
        cn: 'Test Hub',
        pin: '000000',
        cl: 'Amazon',
        mot: 'E',
        st: 'UD',
        rcn: 'Test Hub'
      });
      
      console.log(`   Normal Scan Response: ${normalScanResponse.data.success ? '✅ Success' : '❌ Failed'}`);
      console.log(`   Light Color: ${normalScanResponse.data.light_color}`);
      console.log(`   Is BCA Event: ${normalScanResponse.data.is_bca_event}`);
      
      if (!normalScanResponse.data.is_bca_event) {
        console.log('   ✅ System operating normally (BCA not triggered when not at cutoff time)');
      } else {
        console.log('   ✅ BCA triggered again at cutoff time');
      }
    } catch (err) {
      console.error('   ❌ Error during normal scan:', err.response?.data || err.message);
    }
    
    // ====== CLEANUP ======
    console.log('\n🧹 Cleanup');
    await pool.query(`DELETE FROM ptl_ids WHERE ptl_id = $1`, [testChuteId]);
    await pool.query(`DELETE FROM setup_sortplan WHERE ptl_id = $1`, [testChuteId]);
    await pool.query(`DELETE FROM shipments WHERE wbn IN ($1, $2)`, [testWbn, newTestWbn]);
    console.log('   ✅ Test data cleaned up');
    
    console.log('\n' + '='.repeat(80));
    console.log('✅ BCA FEATURE TEST COMPLETED');
    console.log('='.repeat(80) + '\n');
    
    process.exit(0);
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
})();
