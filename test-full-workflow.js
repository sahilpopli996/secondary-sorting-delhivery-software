const { handleScannedShipment } = require('./src/services/shipmentService');

(async () => {
  const wbn = '1490836680977265';

  console.log('\n🔄 FULL WORKFLOW TEST - Starting from scan');
  console.log('=============================================');
  console.log(`WBN: ${wbn}\n`);

  const shipmentData = {
    wbn,
    oid: `ORD-${wbn}`,
    st: 'UD',
    cn: 'Indore_NandViharColony_D (Madhya Pradesh)',
    rcn: 'Delhi_UdhyogNgr_R (Delhi)',
    cl: 'FTPL SURFACE',
    mot: 'S',
    ndc: 'nihalpur mundi, Indore_NandViharColony_D (Madhya Pradesh), 452012',
  };

  try {
    console.log('📤 Calling handleScannedShipment()...\n');
    const result = await handleScannedShipment(shipmentData);

    console.log('\n✅ WORKFLOW COMPLETE\n');
    console.log('📦 Final Result:');
    console.log(JSON.stringify(result, null, 2));

    console.log('\n📊 Analysis:');
    console.log(`   Sorted: ${result.sorted || false}`);
    console.log(`   Chute ID: ${result.chute_id || 'null'}`);
    console.log(`   Reason: ${result.reason || 'null'}`);
    console.log(`   Status: ${result.st || 'null'}`);
    console.log(`   Payload Source: ${result.payload?.source || 'null'}`);

  } catch (error) {
    console.error('\n❌ WORKFLOW FAILED');
    console.error(`Error: ${error.message}`);
    console.error(`Stack: ${error.stack}`);
  }

  process.exit(0);
})();
