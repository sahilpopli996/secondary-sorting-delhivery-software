/**
 * Test Orange Light Logic - Comprehensive Verification
 * 
 * Expected Behavior:
 * 1. First scan of any chute → GREEN
 * 2. Next scan of SAME chute → ORANGE
 * 3. Next scan of SAME chute → GREEN (alternates)
 * 4. Scan of DIFFERENT chute → GREEN (reset)
 * 5. Return to previous chute → GREEN (reset on return)
 */

const http = require('http');

const BASE_URL = 'http://localhost:3000';

async function makeRequest(method, endpoint, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + endpoint);
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const req = http.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            body: JSON.parse(data)
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            body: data
          });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function testOrangeLightLogic() {
  console.log('\n\n========================================');
  console.log('🧪 ORANGE LIGHT LOGIC TEST');
  console.log('========================================\n');

  // Clear database first
  console.log('📋 Clearing chute_scan_history...');
  try {
    await makeRequest('POST', '/api/test/clear-scan-history');
    console.log('✅ History cleared\n');
  } catch (e) {
    console.log('⚠️ Could not clear history:', e.message);
  }

  const tests = [
    {
      name: 'Scan 1: Chute 0001, WBN-A (First scan of Chute 1)',
      chuteId: '0001',
      wbn: 'WBN-A-001',
      expectedColor: 'green',
    },
    {
      name: 'Scan 2: Chute 0001, WBN-B (Same chute, different WBN)',
      chuteId: '0001',
      wbn: 'WBN-B-001',
      expectedColor: 'orange',
    },
    {
      name: 'Scan 3: Chute 0001, WBN-C (Same chute, alternates back)',
      chuteId: '0001',
      wbn: 'WBN-C-001',
      expectedColor: 'green',
    },
    {
      name: 'Scan 4: Chute 0001, WBN-D (Same chute)',
      chuteId: '0001',
      wbn: 'WBN-D-001',
      expectedColor: 'orange',
    },
    {
      name: 'Scan 5: Chute 0002, WBN-E (Different chute → reset)',
      chuteId: '0002',
      wbn: 'WBN-E-001',
      expectedColor: 'green',
    },
    {
      name: 'Scan 6: Chute 0002, WBN-F (Same chute)',
      chuteId: '0002',
      wbn: 'WBN-F-001',
      expectedColor: 'orange',
    },
    {
      name: 'Scan 7: Chute 0001, WBN-G (Return to Chute 1 → reset)',
      chuteId: '0001',
      wbn: 'WBN-G-001',
      expectedColor: 'green',
    },
    {
      name: 'Scan 8: Chute 0001, WBN-H (Same chute)',
      chuteId: '0001',
      wbn: 'WBN-H-001',
      expectedColor: 'orange',
    },
    {
      name: 'Scan 9: Chute 0005, WBN-I (New chute → reset)',
      chuteId: '0005',
      wbn: 'WBN-I-001',
      expectedColor: 'green',
    },
    {
      name: 'Scan 10: Chute 0005, WBN-J (Same chute)',
      chuteId: '0005',
      wbn: 'WBN-J-001',
      expectedColor: 'orange',
    },
    {
      name: 'Scan 11: Chute 0002, WBN-K (Return to Chute 2 → reset)',
      chuteId: '0002',
      wbn: 'WBN-K-001',
      expectedColor: 'green',
    },
    {
      name: 'Scan 12: Chute 0005, WBN-L (Return to Chute 5 → reset)',
      chuteId: '0005',
      wbn: 'WBN-L-001',
      expectedColor: 'green',
    },
  ];

  let passCount = 0;
  let failCount = 0;
  const colorSequence = [];

  for (const test of tests) {
    try {
      console.log(`📍 ${test.name}`);
      
      const response = await makeRequest('POST', '/api/scanner/test-color-logic', {
        wbn: test.wbn,
        chuteId: test.chuteId,
      });

      const result = response.body;
      
      if (!result.success) {
        console.log(`   Error: ${result.error}`);
        failCount++;
        console.log('');
        continue;
      }
      
      const actualColor = result?.lightColor || 'unknown';
      const passed = actualColor === test.expectedColor;
      
      colorSequence.push({
        wbn: test.wbn,
        chute: test.chuteId,
        expectedColor: test.expectedColor,
        actualColor: actualColor,
        passed: passed
      });

      if (passed) {
        console.log(`✅ PASS - Got ${actualColor} (expected: ${test.expectedColor})`);
        passCount++;
      } else {
        console.log(`❌ FAIL - Got ${actualColor}, expected ${test.expectedColor}`);
        failCount++;
      }

      if (result?.count !== undefined) {
        console.log(`   Count: ${result.count}`);
      }
      
      console.log('');
    } catch (error) {
      console.log(`❌ ERROR - ${error.message}\n`);
      failCount++;
    }
  }

  console.log('========================================');
  console.log('📊 TEST RESULTS SUMMARY:');
  console.log('========================================');
  
  for (let i = 0; i < colorSequence.length; i++) {
    const item = colorSequence[i];
    const status = item.passed ? '✅' : '❌';
    console.log(`${status} ${i + 1}. Chute ${item.chute}: ${item.actualColor.padEnd(6)} (expected: ${item.expectedColor})`);
  }

  console.log('\n========================================');
  console.log(`📊 FINAL SCORE: ${passCount} PASSED, ${failCount} FAILED OUT OF ${tests.length}`);
  console.log('========================================\n');

  if (failCount === 0) {
    console.log('🎉 ALL TESTS PASSED! Orange light logic is working correctly.');
  } else {
    console.log(`⚠️ ${failCount} tests failed. Check the color logic.`);
  }

  process.exit(failCount === 0 ? 0 : 1);
}

// Wait a moment for server to be ready, then run tests
setTimeout(testOrangeLightLogic, 1000);
