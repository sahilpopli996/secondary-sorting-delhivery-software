const db = require('./src/config/db');
const shipmentService = require('./src/services/shipmentService');

(async () => {
  try {
    console.log('\n===== TESTING BAG 3 AND BAG 8 ROUTING =====\n');

    // Test with specific NDCs that should go to bag 3 and bag 8
    // Let's check what NDCs are configured for PTL 0003 and 0008

    // Get a sample rule from PTL 0003
    const ptl3Rules = await db.query(
      'SELECT ndc_code, mapped_ndc_code, mode, client FROM setup_sortplan WHERE ptl_id = $1 LIMIT 1',
      ['0003']
    );

    // Get a sample rule from PTL 0008
    const ptl8Rules = await db.query(
      'SELECT ndc_code, mapped_ndc_code, mode, client FROM setup_sortplan WHERE ptl_id = $1 LIMIT 1',
      ['0008']
    );

    if (ptl3Rules.rows.length === 0 || ptl8Rules.rows.length === 0) {
      console.log('❌ No rules found for PTL 0003 or 0008');
      process.exit(1);
    }

    const rule3 = ptl3Rules.rows[0];
    const rule8 = ptl8Rules.rows[0];

    console.log('PTL 0003 Sample Rule:', rule3);
    console.log('PTL 0008 Sample Rule:', rule8);

    // Now test the routing with these NDCs
    console.log('\n---Testing PTL 0003 NDC routing---');
    const testData3 = {
      cn: rule3.ndc_code,
      mot: rule3.mode === 'ANY' ? 'E' : rule3.mode,
      cl: rule3.client === 'ANY' ? 'Amazon' : rule3.client,
      st: 'UD'
    };

    const resolved3 = await require('./src/services/shipmentService').resolveChuteIdFromConfig ? 
      (await shipmentService.resolveChuteIdFromConfig || require('./src/services/shipmentService').resolveChuteIdFromConfig)(testData3) : 
      null;

    console.log('Test Data 3:', testData3);
    console.log('Resolved Chute ID for bag 3:', resolved3);

    console.log('\n---Testing PTL 0008 NDC routing---');
    const testData8 = {
      cn: rule8.ndc_code,
      mot: rule8.mode === 'ANY' ? 'E' : rule8.mode,
      cl: rule8.client === 'ANY' ? 'Amazon' : rule8.client,
      st: 'UD'
    };

    // The function is not exported, let me check the shipmentService exports
    const shipmentServiceContent = require('./src/services/shipmentService');
    console.log('\nExported from shipmentService:', Object.keys(shipmentServiceContent).slice(0, 10));

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    console.error(err);
    process.exit(1);
  }
})();
