const axios = require('axios');

async function debugAPI() {
  try {
    console.log('\n🔍 Testing single API call with full response\n');
    
    const response = await axios.post('http://localhost:3000/api/shipments', {
      barcodes: ['9999999999']
    });
    
    console.log('Full API Response:');
    console.log(JSON.stringify(response.data, null, 2));
    
  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
  } finally {
    process.exit(0);
  }
}

debugAPI();
