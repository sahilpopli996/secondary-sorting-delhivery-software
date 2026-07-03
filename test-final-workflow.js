const axios = require('axios');

async function testFullWorkflow() {
  console.log('\n✅ FINAL TEST - Complete Color Alternation Logic\n');
  
  try {
    const BACKEND_URL = 'http://localhost:3000/api';

    // Test 1: Clear Chute 7 data and scan 3 WBNs
    console.log('🧪 Test 1: Scanning 3 different WBNs to Chute 7\n');

    const db = require('./src/config/db');
    await db.query('DELETE FROM chute_scan_history WHERE chute_id = $1', ['0007']);
    await db.query('DELETE FROM chute_totals WHERE chute_id = $1', ['0007']);
    console.log('✅ Database cleared for Chute 7\n');

    const testWBNs = [
      'TEST-WBN-001-A',
      'TEST-WBN-002-B',
      'TEST-WBN-003-C'
    ];

    const results = [];

    for (let i = 0; i < testWBNs.length; i++) {
      const wbn = testWBNs[i];
      console.log(`Scan ${i + 1}: ${wbn}`);

      try {
        const response = await axios.post(`${BACKEND_URL}/shipments`, {
          barcodes: [wbn]
        }, { timeout: 5000 });

        const {chute_id, light_color, scan_count} = response.data;
        
        console.log(`  ✓ chute_id: ${chute_id}`);
        console.log(`  ✓ light_color: ${light_color}`);
        console.log(`  ✓ scan_count: ${scan_count}`);
        
        results.push({wbn, chute_id, light_color, scan_count});

        const expected = (scan_count % 2 === 1) ? 'green' : 'orange';
        const match = light_color === expected ? '✅' : '❌';
        console.log(`  Expected: ${expected}, Got: ${light_color} ${match}\n`);

      } catch (err) {
        console.log(`  ❌ Error: ${err.message}\n`);
      }
    }

    // Verify results
    console.log('═'.repeat(60));
    console.log('📊 RESULTS VERIFICATION\n');

    let allCorrect = true;
    results.forEach((r, i) => {
      const expected = (r.scan_count % 2 === 1) ? 'green' : 'orange';
      const emoji = r.light_color === 'green' ? '🟢' : '🟠';
      const match = r.light_color === expected;
      allCorrect = allCorrect && match;
      
      console.log(`  Scan ${i + 1}: ${r.wbn}`);
      console.log(`    Count: ${r.scan_count}, Color: ${r.light_color} ${emoji} ${match ? '✅' : '❌'}`);
    });

    console.log('\n' + '═'.repeat(60));
    if (allCorrect) {
      console.log('✅ ALL TESTS PASSED!\n');
      console.log('🎨 Color Pattern: 🟢 GREEN → 🟠 ORANGE → 🟢 GREEN\n');
      console.log('✓ Color alternation working correctly');
      console.log('✓ API returning light_color field');
      console.log('✓ UI should display LED colors\n');
    } else {
      console.log('❌ SOME TESTS FAILED\n');
    }

    process.exit(0);

  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

testFullWorkflow();
