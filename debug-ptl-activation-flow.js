/**
 * DEBUG: Trace all PTL activation calls
 * This wrapper logs every time activatePtlAsync or activatePtlChute is called
 */

const Module = require('module');
const originalRequire = Module.prototype.require;

const activationCalls = [];

Module.prototype.require = function(id) {
  const module = originalRequire.apply(this, arguments);
  
  if (id.includes('shipmentService')) {
    const originalHandleScannedShipment = module.handleScannedShipment;
    module.handleScannedShipment = async function(...args) {
      console.log('[DEBUG] handleScannedShipment called');
      return originalHandleScannedShipment.apply(this, args);
    };
  }
  
  return module;
};

// Now require and start the app
const db = require('./src/config/db');

(async () => {
  try {
    console.log('\n===== ANALYZING PTL ACTIVATION FLOW =====\n');

    // Test: manually call handleScannedShipment with a test shipment destined for bag 3
    const shipmentService = require('./src/services/shipmentService');

    console.log('Available exports from shipmentService:', Object.keys(shipmentService));

    // Get an NDC that should route to bag 3
    const ptl3Rule = await db.query(
      'SELECT ndc_code FROM setup_sortplan WHERE ptl_id = $1 LIMIT 1',
      ['0003']
    );

    if (ptl3Rule.rows.length === 0) {
      console.log('❌ No rules found for PTL 0003');
      process.exit(1);
    }

    const testNdc = ptl3Rule.rows[0].ndc_code;
    console.log(`\nTesting with NDC: ${testNdc} (should route to PTL 0003)`);

    // Test shipment data for bag 3
    const testShipment3 = {
      wbn: '12345678901',
      cn: testNdc,
      mot: 'E',
      cl: 'Amazon',
      st: 'UD',
      pin: '500000',
      rcn: 'General Hub'
    };

    console.log('\n--- Calling handleScannedShipment for bag 3 ---');
    console.log('Input:', testShipment3);

    const result3 = await shipmentService.handleScannedShipment(testShipment3);
    console.log('\nResult:', result3);
    console.log('Resolved Chute ID:', result3.chute_id);

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    console.error(err);
    process.exit(1);
  }
})();
