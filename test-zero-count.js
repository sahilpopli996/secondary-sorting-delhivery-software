const http = require('http');

// Test: Activate with explicit awbCount = 0
console.log('\n=== Test: Seal Bag (activate PTL with zero count) ===');

const payload = JSON.stringify({
  chuteId: '0010',
  lightColor: 'green',
  awbCount: 0
});

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/ptl-activate',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': payload.length
  }
};

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const result = JSON.parse(data);
    console.log('Status:', res.statusCode);
    console.log('FULL Response:', JSON.stringify(result, null, 2));
    console.log('\n[DEBUG INFO]');
    if (result.debug) {
      console.log(JSON.stringify(result.debug, null, 2));
    } else {
      console.log('No debug info in response');
    }
    
    if (res.statusCode === 200 && result.data?.awbCount === 0) {
      console.log('\n✅ SUCCESS: PTL activated with count = 0');
    } else {
      console.log('\n❌ FAIL: Expected awbCount = 0, got:', result.data?.awbCount);
    }
  });
});

req.on('error', err => console.error('Error:', err.message));
req.write(payload);
req.end();
