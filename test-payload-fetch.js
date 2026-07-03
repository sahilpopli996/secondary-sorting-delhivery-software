const { handleScannedShipment } = require('./src/services/shipmentService');

(async () => {
  const wbn = '46204710015514';

  console.log('\n🔍 PAYLOAD FETCH TEST');
  console.log('====================\n');

  const shipmentData = {
    wbn,
  };

  try {
    console.log(`📤 Fetching payload for WBN: ${wbn}\n`);
    const result = await handleScannedShipment(shipmentData);

    if (result?.payload?.delhivery) {
      console.log('\n✅ PAYLOAD RETRIEVED\n');
      console.log(JSON.stringify(result.payload.delhivery, null, 2));
    } else {
      console.log('\n❌ NO DELHIVERY PAYLOAD FOUND');
      console.log('Full result:');
      console.log(JSON.stringify(result, null, 2));
    }

  } catch (error) {
    console.error('\n❌ ERROR');
    console.error(`Message: ${error.message}`);
  }

  process.exit(0);
})();
