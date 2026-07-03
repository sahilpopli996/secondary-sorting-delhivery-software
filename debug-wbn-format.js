const db = require('./src/config/db');

(async () => {
  try {
    // Get shipment details for the scanned WBN
    const scannedWbn = '1490836680977265';
    const result = await db.query(
      'SELECT wbn, cn, mot, cl, st FROM shipments WHERE wbn = $1',
      [scannedWbn]
    );
    
    if (result.rows.length > 0) {
      const row = result.rows[0];
      console.log('\n=== Shipment Details ===');
      console.log('WBN:', row.wbn);
      console.log('CN (NDC):', row.cn);
      console.log('MOT (Mode):', row.mot);
      console.log('CL (Client):', row.cl);
      console.log('ST (Status):', row.st);

      // Now check which setup rules might match
      console.log('\n=== Checking Chute Assignment Rules ===');
      const rules = await db.query(
        'SELECT ptl_id, ndc_code, mapped_ndc_code, mode, client FROM setup_sortplan'
      );

      console.log(`Total rules: ${rules.rows.length}\n`);
      
      // Find matching rules
      let matchCount = 0;
      rules.rows.forEach(rule => {
        const ndcMatch = (rule.ndc_code || '').toLowerCase().includes((row.cn || '').toLowerCase());
        const modeMatch = rule.mode === 'ANY' || rule.mode === row.mot;
        const clientMatch = rule.client === 'ANY' || rule.client === row.cl;
        
        if (ndcMatch && modeMatch && clientMatch) {
          matchCount++;
          console.log(`✅ MATCH: PTL ${rule.ptl_id}`);
          console.log(`  NDC: ${rule.ndc_code} → ${rule.mapped_ndc_code}`);
          console.log(`  Mode: ${rule.mode}, Client: ${rule.client}\n`);
        }
      });

      if (matchCount === 0) {
        console.log('❌ NO MATCHING RULES found for this shipment!');
      }

    } else {
      console.log('WBN not found');
    }

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    console.error(err.stack);
    process.exit(1);
  }
})();
