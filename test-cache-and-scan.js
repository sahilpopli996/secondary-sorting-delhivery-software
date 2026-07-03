const axios = require('axios');

(async () => {
  try {
    console.log('Clearing backend cache...');
    await axios.get('http://localhost:3000/cache/clear');
    console.log('✅ Cache cleared\n');
    
    // Now test a single scan
    console.log('Testing single scan with TEST001...');
    const response = await axios.post('http://localhost:3000/api/shipments', {
      barcodes: ['TEST001']
    });
    
    console.log('Response:');
    console.log(JSON.stringify(response.data, null, 2));
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
    process.exit(1);
  }
})();
