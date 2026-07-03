const http = require('http');

/**
 * This script manually triggers PTL activation for bags 3 and 8
 * to verify the hardware is receiving commands
 */

const activatePtl = (chuteId, lightColor) => {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      chuteId: chuteId,
      lightColor: lightColor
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

    console.log(`\n🔧 Sending PTL activation request for chute ${chuteId} (${lightColor})...`);
    
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        console.log(`✅ Response Status: ${res.statusCode}`);
        console.log(`   Response Body: ${data}`);
        try {
          const parsed = JSON.parse(data);
          console.log(`   Parsed: `, parsed);
        } catch (e) {
          console.log(`   (Could not parse JSON)`);
        }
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
  console.log('MANUAL PTL ACTIVATION TEST');
  console.log('='.repeat(70));

  try {
    // Test bag 3 activation
    await new Promise(r => setTimeout(r, 500)); // Wait 0.5s
    await activatePtl('0003', 'green');

    // Test bag 8 activation
    await new Promise(r => setTimeout(r, 500));
    await activatePtl('0008', 'orange');

    // Test bag 3 again
    await new Promise(r => setTimeout(r, 500));
    await activatePtl('0003', 'orange');

    console.log('\n' + '='.repeat(70));
    console.log('TEST COMPLETE - Check hardware and server logs');
    console.log('='.repeat(70));
    process.exit(0);
  } catch (err) {
    console.error('Test failed:', err);
    process.exit(1);
  }
})();
