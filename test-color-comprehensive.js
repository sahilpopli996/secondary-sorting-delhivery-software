const db = require('./src/config/db');
const axios = require('axios');

async function testColorFeaturesComprehensive() {
  try {
    console.log('\n🎨 Comprehensive Color Feature Test\n');
    
    // Step 1: Create test shipments with specific chute assignments
    console.log('Step 1: Setting up test shipments...');
    await db.query(`DELETE FROM shipments WHERE wbn LIKE 'TEST%'`);
    await db.query(`DELETE FROM chute_scan_history WHERE wbn LIKE 'TEST%'`);
    
    const testWBNs = [
      'TEST001', 'TEST002', 'TEST003', 'TEST004', 'TEST005', 'TEST006', 'TEST007'
    ];
    
    for (let i = 0; i < testWBNs.length; i++) {
      const chute = i < 3 ? '0001' : i < 5 ? '0002' : '0001';
      await db.query(
        `INSERT INTO shipments (wbn, chute_id, oid, pin, cl, mot, st, sorted, payload) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8)`,
        [testWBNs[i], chute, `ORD-${testWBNs[i]}`, '000000', 'Amazon', 'E', 'SORTED', '{}']
      );
    }
    console.log('✅ Test shipments created\n');
    
    // Step 2: Clear scan history and test
    console.log('Step 2: Clearing scan history...');
    await db.query(`DELETE FROM chute_scan_history WHERE wbn LIKE 'TEST%'`);
    console.log('✅ Scan history cleared\n');
    
    // Step 3: Simulate scans
    console.log('Step 3: Simulating scans via API...\n');
    
    const expectedSequence = [
      { wbn: 'TEST001', chute: '0001', expected: 'green', desc: 'Chute 0001 - 1st EVER' },
      { wbn: 'TEST002', chute: '0001', expected: 'orange', desc: 'Chute 0001 - 2nd (same→alternate)' },
      { wbn: 'TEST003', chute: '0001', expected: 'green', desc: 'Chute 0001 - 3rd (same→alternate)' },
      { wbn: 'TEST004', chute: '0002', expected: 'green', desc: 'Chute 0002 - 1st (diff→reset)' },
      { wbn: 'TEST005', chute: '0002', expected: 'orange', desc: 'Chute 0002 - 2nd (same→alternate)' },
      { wbn: 'TEST006', chute: '0001', expected: 'green', desc: 'Chute 0001 - 4th (diff→reset)' },
      { wbn: 'TEST007', chute: '0001', expected: 'orange', desc: 'Chute 0001 - 5th (same→alternate)' },
    ];
    
    let passed = 0;
    let failed = 0;
    
    for (const test of expectedSequence) {
      try {
        const response = await axios.post('http://localhost:3000/api/shipments', {
          barcodes: [test.wbn]
        });
        
        const color = response.data.light_color;
        const chute = response.data.chute_id;
        const match = color === test.expected && chute === test.chute;
        
        if (match) {
          console.log(`✅ ${test.desc}`);
          console.log(`   Chute: ${chute}, Color: ${color.toUpperCase()}`);
          passed++;
        } else {
          console.log(`❌ ${test.desc}`);
          console.log(`   Expected: Chute ${test.chute}/${test.expected.toUpperCase()}`);
          console.log(`   Got: Chute ${chute}/${color?.toUpperCase() || 'N/A'}`);
          failed++;
        }
      } catch (error) {
        console.log(`❌ ${test.desc}: ${error.message}`);
        failed++;
      }
    }
    
    console.log(`\n📊 Results: ${passed}/${passed + failed} PASSED\n`);
    
    if (failed === 0) {
      console.log('✅ ALL TESTS PASSED! Feature is working correctly.\n');
    } else {
      console.log(`❌ ${failed} tests failed\n`);
    }
    
  } catch (error) {
    console.error('❌ Test error:', error.message);
  } finally {
    process.exit(0);
  }
}

testColorFeaturesComprehensive();
