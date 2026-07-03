const http = require('http');

/**
 * Test the complete seal operation which should activate BLUE light
 */

const apiCall = (path, method, body) => {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(body);

    const options = {
      hostname: 'localhost',
      port: 3000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': postData.length
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
};

(async () => {
  console.log('='.repeat(80));
  console.log('TESTING SEAL BAG OPERATION → SHOULD SHOW BLUE LIGHT');
  console.log('='.repeat(80));

  try {
    // Test 1: Simulate sealing bag D0003 with seal number S001
    console.log('\n📦 Test 1: Sealing bag D0003 with seal #S001...');
    const sealRes = await apiCall('/api/bags/close', 'POST', {
      bagCode: 'D0003',
      sealNumber: 'S001',
      operator: 'test_operator'
    });
    
    console.log(`✅ Seal Response Status: ${sealRes.status}`);
    if (sealRes.body.success) {
      console.log(`   Sealed at: ${sealRes.body.data?.sealed_at || 'N/A'}`);
      console.log(`   AWB Count: ${sealRes.body.data?.awb_count || 'N/A'}`);
    } else {
      console.log(`   Error: ${sealRes.body.error}`);
    }

    // Test 2: Manual blue light activation for chute 0003
    console.log('\n💡 Test 2: Manually activating BLUE light for chute 0003...');
    const ptlRes = await apiCall('/api/ptl-activate', 'POST', {
      chuteId: '0003',
      lightColor: 'blue',
      awbCount: 0
    });
    
    console.log(`✅ PTL Response Status: ${ptlRes.status}`);
    console.log(`   Light Color: ${ptlRes.body.data?.lightColor || 'N/A'}`);
    console.log(`   Message: ${ptlRes.body.data?.message || 'N/A'}`);

    // Test 3: Compare with GREEN and ORANGE
    await new Promise(r => setTimeout(r, 500));
    console.log('\n🟢 Test 3: GREEN light (for comparison)...');
    const greenRes = await apiCall('/api/ptl-activate', 'POST', {
      chuteId: '0003',
      lightColor: 'green',
      awbCount: 1
    });
    console.log(`   Light Color: ${greenRes.body.data?.lightColor || 'N/A'}`);

    await new Promise(r => setTimeout(r, 500));
    console.log('\n🟠 Test 4: ORANGE light (for comparison)...');
    const orangeRes = await apiCall('/api/ptl-activate', 'POST', {
      chuteId: '0003',
      lightColor: 'orange',
      awbCount: 2
    });
    console.log(`   Light Color: ${orangeRes.body.data?.lightColor || 'N/A'}`);

    console.log('\n' + '='.repeat(80));
    console.log('✅ ALL TESTS COMPLETE');
    console.log('Expected: Bag seal → BLUE light');
    console.log('Check PTL hardware display for correct color codes');
    console.log('='.repeat(80));
    process.exit(0);
  } catch (err) {
    console.error('❌ Test error:', err.message);
    process.exit(1);
  }
})();
