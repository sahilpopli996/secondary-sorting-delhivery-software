const { handleScannedShipment } = require('./src/services/shipmentService');

(async () => {
  const wbn = '4346612238483';

  console.log('\n🔄 FULL WORKFLOW TEST - WBN 4346612238483');
  console.log('=============================================\n');

  const shipmentData = {
    wbn,
    oid: '4002052372',
    st: 'UD',
    cn: 'Noida_KheraDharmpura_L (Uttar Pradesh)',
    rcn: 'Delhi_SanjayColony_L (Delhi)',
    cl: 'GRACIOUSCFT6 B2B',
    mot: 'S',
    ndc: 'Noida_Bairangpur_GW (Uttar Pradesh)',
  };

  try {
    console.log('📤 Calling handleScannedShipment()...\n');
    const result = await handleScannedShipment(shipmentData);

    console.log('\n✅ WORKFLOW COMPLETE\n');
    console.log('📊 Result Summary:');
    console.log(`   ✓ Sorted: ${result.sorted || false}`);
    console.log(`   ✓ Chute ID: ${result.chute_id || 'null'}`);
    console.log(`   ✓ Reason: ${result.reason || 'null'}`);
    console.log(`   ✓ Status: ${result.st || 'null'}`);
    console.log(`   ✓ Payload Source: ${result.payload?.source || 'null'}`);

    if (result.payload?.delhivery) {
      console.log('\n📦 Delhivery Payload:');
      console.log(`   - WBN: ${result.payload.delhivery.wbn}`);
      console.log(`   - OID: ${result.payload.delhivery.oid}`);
      console.log(`   - Chute: ${result.payload.delhivery.chute_id}`);
      console.log(`   - City: ${result.payload.delhivery.cn}`);
      console.log(`   - Receiver: ${result.payload.delhivery.rcn}`);
    }

  } catch (error) {
    console.error('\n❌ WORKFLOW FAILED');
    console.error(`Error: ${error.message}`);
  }

  process.exit(0);
})();
