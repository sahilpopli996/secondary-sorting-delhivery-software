const db = require('./src/config/db');
const fs = require('fs');

/**
 * This script traces the PTL activation flow for bags 3 and 8
 * by reading and analyzing the shipmentService.js code structure
 */

console.log('='.repeat(80));
console.log('TRACING PTL ACTIVATION FLOW FOR BAGS 3 AND 8');
console.log('='.repeat(80));

(async () => {
  try {
    // Step 1: Check if there are any recent shipments for bag 3
    console.log('\n--- CHECKING RECENT SHIPMENTS FOR BAG 3 ---');
    const bag3Result = await db.query(
      `SELECT 
        wbn, 
        chute_id, 
        created_at,
        cn,
        mot,
        cl
      FROM shipments
      WHERE chute_id = '0003'
      ORDER BY created_at DESC
      LIMIT 5;`
    );
    
    if (bag3Result.rows.length > 0) {
      console.log('✅ Found recent shipments for bag 3:');
      console.table(bag3Result.rows);
    } else {
      console.log('❌ NO shipments found for bag 3 in database!');
      console.log('   This suggests PTL activation is not being reached OR shipments are being rejected.');
    }

    // Step 2: Check if there are any recent shipments for bag 8
    console.log('\n--- CHECKING RECENT SHIPMENTS FOR BAG 8 ---');
    const bag8Result = await db.query(
      `SELECT 
        wbn, 
        chute_id, 
        created_at,
        cn,
        mot,
        cl
      FROM shipments
      WHERE chute_id = '0008'
      ORDER BY created_at DESC
      LIMIT 5;`
    );
    
    if (bag8Result.rows.length > 0) {
      console.log('✅ Found recent shipments for bag 8:');
      console.table(bag8Result.rows);
    } else {
      console.log('❌ NO shipments found for bag 8 in database!');
    }

    // Step 3: Check chute_scan_history for bag 3 and 8
    console.log('\n--- CHECKING SCAN HISTORY FOR BAGS 3 AND 8 ---');
    const scanHistoryResult = await db.query(
      `SELECT 
        chute_id, 
        COUNT(*) as scan_count,
        MAX(scan_timestamp) as latest_scan
      FROM chute_scan_history
      WHERE chute_id IN ('0003', '0008')
      GROUP BY chute_id;`
    );
    
    console.log('Scan history:');
    console.table(scanHistoryResult.rows);

    // Step 4: Check the shipmentService.js code structure to see where activatePtlAsync is called
    console.log('\n--- CODE FLOW ANALYSIS ---');
    const shipmentServiceCode = fs.readFileSync('./src/services/shipmentService.js', 'utf8');
    
    // Find all calls to activatePtlAsync and their context
    const activatePtlAsyncPattern = /activatePtlAsync\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/g;
    const matches = Array.from(shipmentServiceCode.matchAll(activatePtlAsyncPattern));
    
    console.log(`\n📍 Found ${matches.length - 1} calls to activatePtlAsync (excluding definition)`);
    
    matches.forEach((match, idx) => {
      if (idx === 0) return; // Skip definition
      const chuteIdParam = match[1].trim();
      const colorParam = match[2].trim();
      const position = match.index;
      const lineNum = shipmentServiceCode.substring(0, position).split('\n').length;
      
      console.log(`\n   Call ${idx}: Line ${lineNum}`);
      console.log(`   - Chute ID param: ${chuteIdParam}`);
      console.log(`   - Color param: ${colorParam}`);
    });

    // Step 5: Check for any error logs related to bag 3 or 8
    console.log('\n--- CHECKING FOR ROUTING ERRORS ---');
    const errorCheckResult = await db.query(
      `SELECT 
        wbn, 
        chute_id,
        created_at
      FROM shipments
      WHERE chute_id IN ('0003', '0008')
      ORDER BY created_at DESC
      LIMIT 10;`
    );
    
    if (errorCheckResult.rows.length > 0) {
      console.log('Recent shipment statuses:');
      console.table(errorCheckResult.rows);
    }

    console.log('\n' + '='.repeat(80));
    console.log('ANALYSIS COMPLETE');
    console.log('='.repeat(80));

  } catch (err) {
    console.error('Error during trace:', err);
  } finally {
    process.exit(0);
  }
})();
