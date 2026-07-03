const axios = require('axios');
require('dotenv').config();

(async () => {
  const wbn = '1490836680977265';
  const apiBaseUrl = process.env.DELHIVERY_API_URL || 'https://hq.delhivery.com/api/p/search';
  const token = process.env.DELHIVERY_TOKEN || '';
  
  console.log('\n🔍 DIRECT DELHIVERY API FETCH TEST');
  console.log('=====================================');
  console.log(`WBN: ${wbn}`);
  console.log(`Base URL: ${apiBaseUrl}`);
  console.log(`Token: ${token.substring(0, 30)}...`);

  // Build the URL the same way as shipmentService
  let apiUrl = apiBaseUrl;
  let params = { wbns: wbn };

  if (apiBaseUrl.includes('{wbn}')) {
    apiUrl = apiBaseUrl.replace('{wbn}', encodeURIComponent(wbn));
    params = null;
    console.log(`\n✅ Using placeholder format: ${apiUrl}`);
  } else if (!apiBaseUrl.includes('/api/p/search')) {
    apiUrl = apiBaseUrl.replace(/\/+$/, '') + `/${encodeURIComponent(wbn)}`;
    params = null;
    console.log(`\n✅ Using path-append format: ${apiUrl}`);
  } else {
    console.log(`\n✅ Using legacy format with query params`);
  }

  const config = {
    params,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: token,
    },
    timeout: 10000,
  };

  console.log(`\n📋 Request Config:`);
  console.log(`   URL: ${apiUrl}`);
  console.log(`   Method: GET`);
  console.log(`   Headers: ${JSON.stringify(config.headers, null, 2)}`);
  console.log(`   Params: ${params ? JSON.stringify(params) : 'none'}`);

  try {
    console.log(`\n⏳ Sending request...`);
    const response = await axios.get(apiUrl, config);
    
    console.log(`\n✅ SUCCESS - Status: ${response.status}`);
    console.log(`\n📦 Response Data:`);
    console.log(JSON.stringify(response.data, null, 2));

    // Parse result
    if (response.data?.result?.length > 0) {
      const parcel = response.data.result[0];
      console.log(`\n🎯 Parcel Found:`);
      console.log(`   WBN: ${parcel.wbn}`);
      console.log(`   Chute ID: ${parcel.chute_id}`);
      console.log(`   Status: ${parcel.st}`);
      console.log(`   City: ${parcel.cn}`);
      console.log(`   Receiver City: ${parcel.rcn}`);
    } else {
      console.log(`\n⚠️  No parcels in result array`);
    }
  } catch (error) {
    console.log(`\n❌ FAILED - Status: ${error.response?.status}`);
    console.log(`\n📋 Error Details:`);
    console.log(`   Message: ${error.message}`);
    console.log(`   Status Code: ${error.response?.status}`);
    
    if (error.response?.data) {
      console.log(`\n📄 Response Body:`);
      const body = error.response.data;
      if (typeof body === 'string' && body.includes('html')) {
        console.log('   [HTML Response - likely 404 or server error]');
        console.log(`   First 500 chars: ${body.substring(0, 500)}`);
      } else {
        console.log(JSON.stringify(body, null, 2));
      }
    }
    
    console.log(`\n💡 Troubleshooting:`);
    console.log(`   - Check if the base URL is correct`);
    console.log(`   - Verify the token is valid and not expired`);
    console.log(`   - Ensure WBN format matches what the API expects`);
  }
})();
