const http = require('http');

/**
 * Test blue light activation for bag sealing
 */

const activatePtlWithColor = (chuteId, color) => {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      chuteId: chuteId,
      lightColor: color,
      awbCount: 0
    });

    const options = {
      hostname: 'localhost',
      port: 3000,
      path: '/api/ptl-activate',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': postData.length
      }
    };

    console.log(`\n🔧 Testing ${color.toUpperCase()} light for chute ${chuteId}...`);
    
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        console.log(`✅ Response Status: ${res.statusCode}`);
        try {
          const parsed = JSON.parse(data);
          console.log(`   Light Color: ${parsed.data?.lightColor || 'N/A'}`);
          console.log(`   Message: ${parsed.data?.message || 'N/A'}`);
        } catch (e) {}
        resolve();
      });
    });

    req.on('error', (error) => {
      console.error(`❌ Error: ${error.message}`);
      reject(error);
    });

    req.write(postData);
    req.end();
  });
};

(async () => {
  console.log('='.repeat(70));
  console.log('TESTING BLUE LIGHT FOR BAG CLEAR OPERATION');
  console.log('='.repeat(70));

  try {
    // Test green light (normal)
    await new Promise(r => setTimeout(r, 500));
    await activatePtlWithColor('0003', 'green');

    // Test orange light (normal)
    await new Promise(r => setTimeout(r, 500));
    await activatePtlWithColor('0003', 'orange');

    // Test BLUE light (bag sealed/clear)
    await new Promise(r => setTimeout(r, 500));
    await activatePtlWithColor('0003', 'blue');

    console.log('\n' + '='.repeat(70));
    console.log('✅ BLUE LIGHT TEST COMPLETE');
    console.log('Check hardware - bag 3 should now show BLUE light');
    console.log('='.repeat(70));
    process.exit(0);
  } catch (err) {
    console.error('Test failed:', err);
    process.exit(1);
  }
})();
