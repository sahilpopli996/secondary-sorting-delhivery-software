const { handleScannedShipment } = require('./src/services/shipmentService');

(async () => {
  try {
    const shipment = {
      wbn: "1490836685056515",
      oid: "ORD-1490836685056515",
      cn: null,
      pin: "000000",
      cl: "Amazon",
      mot: "E",
      st: "UD",
      rcn: null,
      chute_id: null,
    };

    console.log('Calling handleScannedShipment...');
    const result = await handleScannedShipment(shipment);
    
    console.log('\nResult from handleScannedShipment:');
    console.log('scan_count:', result?.scan_count);
    console.log('light_color:', result?.light_color);
    console.log('is_first_scan:', result?.is_first_scan);
    console.log('\nFull result keys:', Object.keys(result).slice(0, 20));
    
    // Check if payload has scan_count
    if (result?.payload?.delhivery) {
      console.log('payload.delhivery.scan_count:', result.payload.delhivery.scan_count);
    }

    process.exit(0);
  } catch(e) {
    console.error('Error:', e.message);
    console.error(e.stack);
    process.exit(1);
  }
})();
