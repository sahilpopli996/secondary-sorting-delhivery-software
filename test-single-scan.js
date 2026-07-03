const axios = require('axios');

async function testSingleScan() {
  try {
    console.log('\n🔍 Testing single API scan with diagnostic output\n');
    
    // Use a test WBN
    const testWBN = 'TEST123456789';
    
    console.log(`Scanning WBN: ${testWBN}\n`);
    
    const response = await axios.post('http://localhost:3000/api/shipments', {
      barcodes: [testWBN]
    });
    
    console.log('Full API Response:');
    console.log(JSON.stringify(response.data, null, 2));
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
    process.exit(1);
  }
}

testSingleScan();
