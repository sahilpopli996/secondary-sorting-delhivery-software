const { handleScannedShipment } = require('./src/services/shipmentService');
(async () => {
  try {
    const wbn = '232910220463';
    console.log('RUNNING SCAN CHECK FOR WBN', wbn);
    const result = await handleScannedShipment({
      wbn,
      oid: `ORD-${wbn}`,
      cn: null,
      pin: '000000',
      cl: 'Scanner',
      mot: 'E',
      st: 'UD',
      rcn: null,
      chute_id: null,
      source: 'scanner_check'
    });
    console.log('RESULT', JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('ERROR', err);
  }
})();
