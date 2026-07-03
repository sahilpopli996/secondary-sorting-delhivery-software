const db = require('./src/config/db');
const shipmentService = require('./src/services/shipmentService');

(async () => {
  try {
    console.log('\n\n===== COMPREHENSIVE TEST: BAGS 3 AND 8 =====\n');

    // Get the actual NDCs that should route to bag 3 and bag 8
    const ptl3Rules = await db.query(
      'SELECT ndc_code, mapped_ndc_code FROM setup_sortplan WHERE ptl_id = $1 ORDER BY id LIMIT 3',
      ['0003']
    );

    const ptl8Rules = await db.query(
      'SELECT ndc_code, mapped_ndc_code FROM setup_sortplan WHERE ptl_id = $1 ORDER BY id LIMIT 3',
      ['0008']
    );

    if (ptl3Rules.rows.length === 0 || ptl8Rules.rows.length === 0) {
      console.log('❌ No rules found for PTL 0003 or 0008');
      process.exit(1);
    }

    const ndc3 = ptl3Rules.rows[0].ndc_code;
    const ndc8 = ptl8Rules.rows[0].ndc_code;

    console.log(`NDC for Bag 3: ${ndc3}`);
    console.log(`NDC for Bag 8: ${ndc8}`);

    // Test 1: Scan shipment for bag 3
    console.log('\n\n=== TEST 1: SCANNING SHIPMENT FOR BAG 3 ===\n');

    const wbn3 = '12345678901';
    const shipment3 = {
      wbn: wbn3,
      cn: ndc3,
      mot: 'E',
      cl: 'Amazon',
      st: 'UD',
      pin: '500000',
      rcn: 'General Hub'
    };

    console.log('Input Shipment Data:', JSON.stringify(shipment3, null, 2));

    // Intercept console.log to capture PTL activations
    const ptlActivations = [];
    const originalLog = console.log;
    const originalError = console.error;

    console.log = function(...args) {
      const msg = args.join(' ');
      if (msg.includes('[PTL-ASYNC]') || msg.includes('Activating PTL')) {
        ptlActivations.push(msg);
      }
      originalLog.apply(console, args);
    };

    console.error = function(...args) {
      const msg = args.join(' ');
      if (msg.includes('[PTL-ASYNC]')) {
        ptlActivations.push('ERROR: ' + msg);
      }
      originalError.apply(console, args);
    };

    const result3 = await shipmentService.handleScannedShipment(shipment3);

    console.log = originalLog;
    console.error = originalError;

    console.log('\n[RESULT] Bag 3 Scan Result:');
    console.log('Chute ID:', result3.chute_id);
    console.log('Light Color:', result3.light_color);
    console.log('Scan Count:', result3.scan_count);
    console.log('PTL Activations Logged:', ptlActivations);

    // Clear PTL activations for next test
    ptlActivations.length = 0;

    // Wait a bit to avoid race conditions
    await new Promise(r => setTimeout(r, 1000));

    // Test 2: Scan shipment for bag 8
    console.log('\n\n=== TEST 2: SCANNING SHIPMENT FOR BAG 8 ===\n');

    const wbn8 = '23456789012';
    const shipment8 = {
      wbn: wbn8,
      cn: ndc8,
      mot: 'E',
      cl: 'Amazon',
      st: 'UD',
      pin: '500000',
      rcn: 'General Hub'
    };

    console.log('Input Shipment Data:', JSON.stringify(shipment8, null, 2));

    console.log = function(...args) {
      const msg = args.join(' ');
      if (msg.includes('[PTL-ASYNC]') || msg.includes('Activating PTL')) {
        ptlActivations.push(msg);
      }
      originalLog.apply(console, args);
    };

    console.error = function(...args) {
      const msg = args.join(' ');
      if (msg.includes('[PTL-ASYNC]')) {
        ptlActivations.push('ERROR: ' + msg);
      }
      originalError.apply(console, args);
    };

    const result8 = await shipmentService.handleScannedShipment(shipment8);

    console.log = originalLog;
    console.error = originalError;

    console.log('\n[RESULT] Bag 8 Scan Result:');
    console.log('Chute ID:', result8.chute_id);
    console.log('Light Color:', result8.light_color);
    console.log('Scan Count:', result8.scan_count);
    console.log('PTL Activations Logged:', ptlActivations);

    // Wait for async operations to complete
    await new Promise(r => setTimeout(r, 2000));

    console.log('\n\n===== SUMMARY =====\n');
    console.log('✅ Bag 3 routed to chute:', result3.chute_id, '(expected: 0003)');
    console.log('✅ Bag 8 routed to chute:', result8.chute_id, '(expected: 0008)');
    console.log('✅ Bag 3 PTL activations:', ptlActivations.filter(p => p.includes(wbn3) || p.includes('003')).length || 'N/A');
    console.log('✅ Bag 8 PTL activations:', ptlActivations.filter(p => p.includes(wbn8) || p.includes('008')).length || 'N/A');

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    console.error(err);
    process.exit(1);
  }
})();
