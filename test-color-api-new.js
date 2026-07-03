const axios = require('axios');
const db = require('./src/config/db');

async function testColorViaAPI() {
  try {
    console.log('\n🎨 Testing Color Logic Via Backend API\n');
    
    // Clear database
    await db.query('DELETE FROM chute_scan_history');
    console.log('✅ Cleared scan history\n');
    
    // Test scans via API (using real WBNs from database)
    const testScans = [
      { wbn: '1111111111', expected: 'green', label: 'Scan 1 (FIRST EVER)' },
      { wbn: '111111111111', expected: 'orange', label: 'Scan 2 (same chute → alternate)' },
      { wbn: '11675183979912', expected: 'green', label: 'Scan 3 (same chute → alternate)' },
      { wbn: '12345678901', expected: 'green', label: 'Scan 4 (different chute → reset)' },
      { wbn: '1331146988792', expected: 'orange', label: 'Scan 5 (same chute → alternate)' },
      { wbn: '1331146989260', expected: 'green', label: 'Scan 6 (different chute → reset)' },
      { wbn: '1331146989396', expected: 'orange', label: 'Scan 7 (same chute → alternate)' },
    ];
    
    let passed = 0;
    let failed = 0;
    
    for (const scan of testScans) {
      try {
        // Call backend API
        const response = await axios.post('http://localhost:3000/api/shipments', {
          barcodes: [scan.wbn]
        });
        
        const actualColor = response.data.light_color;
        const match = actualColor === scan.expected;
        
        if (match) {
          console.log(`✅ ${scan.label}`);
          console.log(`   Expected: ${scan.expected.toUpperCase()}, Got: ${actualColor?.toUpperCase() || 'N/A'}`);
          passed++;
        } else {
          console.log(`❌ ${scan.label}`);
          console.log(`   Expected: ${scan.expected.toUpperCase()}, Got: ${actualColor?.toUpperCase() || 'N/A'}`);
          failed++;
        }
      } catch (error) {
        console.log(`❌ ${scan.label}: ${error.message}`);
        failed++;
      }
    }
    
    console.log(`\n📊 Results: ${passed}/${passed + failed} passed\n`);
    
    if (failed === 0) {
      console.log('✅ ALL TESTS PASSED!\n');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

testColorViaAPI();
