const db = require('./src/config/db');

(async () => {
  try {
    // Get all unique NDCs for PTL 0003
    const result = await db.query(
      `SELECT DISTINCT ndc_code, mapped_ndc_code, mode, client 
       FROM setup_sortplan 
       WHERE ptl_id = '0003' 
       ORDER BY ndc_code 
       LIMIT 5`
    );

    console.log('\nPTL 0003 Sample Rules:\n');
    for (const row of result.rows) {
      console.log(`NDC: ${row.ndc_code}`);
      console.log(`  Mapped: ${row.mapped_ndc_code}`);
      console.log(`  Mode: ${row.mode}`);
      console.log(`  Client: ${row.client}\n`);
    }

    // Test normalization
    const normalizeText = (value) =>
      String(value ?? "")
        .normalize("NFKC")
        .replace(/\uFEFF/g, "")
        .replace(/[^a-z0-9]+/gi, "")
        .toLowerCase();

    if (result.rows.length > 0) {
      const ndc = result.rows[0].ndc_code;
      const mapped = result.rows[0].mapped_ndc_code;
      
      console.log(`\nNormalization Test:`);
      console.log(`Original NDC: "${ndc}"`);
      console.log(`Normalized: "${normalizeText(ndc)}"`);
      console.log(`Original Mapped: "${mapped}"`);
      console.log(`Normalized: "${normalizeText(mapped)}"`);

      // Now test if a shipment with this NDC would match
      const testShipmentNdc = ndc;
      console.log(`\nTest Shipment NDC: "${testShipmentNdc}"`);
      console.log(`Normalized: "${normalizeText(testShipmentNdc)}"`);
      console.log(`Match: ${normalizeText(testShipmentNdc) === normalizeText(ndc)}`);
    }

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
