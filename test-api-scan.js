const axios = require('axios');

async function testScanAPI() {
  console.log('\n🧪 TESTING ACTUAL SCAN API ENDPOINT\n');
  
  try {
    // Start the server first - assume it's running on port 3000
    const BACKEND_URL = 'http://localhost:3000/api';

    const testWBNs = [
      '1490836669297290',
      '1490836685184700',
      '1490836685609110'
    ];

    console.log('📡 Sending scans to /api/shipments endpoint...\n');

    for (let i = 0; i < testWBNs.length; i++) {
      const wbn = testWBNs[i];
      console.log(`Scan ${i + 1}: ${wbn}`);

      try {
        const response = await axios.post(`${BACKEND_URL}/shipments`, {
          barcodes: [wbn]
        }, { timeout: 5000 });

        console.log(`  Status: ${response.status}`);
        console.log(`  chute_id: ${response.data.chute_id}`);
        console.log(`  light_color: ${response.data.light_color}`);
        console.log(`  scan_count: ${response.data.scan_count}`);
        console.log(`  is_first_scan: ${response.data.is_first_scan}`);
        console.log();

      } catch (err) {
        console.log(`  ❌ Error: ${err.message}`);
        if (err.response) {
          console.log(`  Response: ${JSON.stringify(err.response.data)}`);
        }
        console.log();
      }
    }

    process.exit(0);

  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

testScanAPI();
