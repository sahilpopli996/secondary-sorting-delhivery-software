const axios = require('axios');

async function testScanCount() {
  try {
    console.log('\n🔍 Testing Frontend scanCount Reception from Backend API\n');
    
    const wbn = '1490836681977484';
    
    console.log(`📤 Sending POST /api/shipments with WBN: ${wbn}`);
    
    const response = await axios.post('http://localhost:3000/api/shipments', {
      barcodes: [wbn]
    });
    
    const data = response.data;
    
    console.log('\n📥 Backend Response Received:');
    console.log(`  ✓ Status: ${data.status || data.st || 'N/A'}`);
    console.log(`  ✓ Chute ID: ${data.chute_id || data.chuteId || 'N/A'}`);
    console.log(`  ✓ Light Color: ${data.light_color || data.lightColor || 'N/A'}`);
    
    const scanCount = data.scan_count || data.scanCount || 'MISSING';
    console.log(`  ✓ Scan Count (scan_count): ${scanCount} (type: ${typeof scanCount})`);
    console.log(`  ✓ Scan Count RAW: "${scanCount}"`);
    console.log(`  ✓ Scan Count Length: ${String(scanCount).length}`);
    
    if (scanCount !== 'MISSING') {
      const isCorrect = scanCount === 7;
      console.log(`\n${isCorrect ? '✅ CORRECT' : '❌ INCORRECT'}: Frontend receives scanCount = ${scanCount}`);
      if (!isCorrect) {
        console.log(`   Expected: 7`);
        console.log(`   Got: ${scanCount}`);
        if (String(scanCount).endsWith('1')) {
          console.log(`   ⚠️  Extra "1" detected!`);
        }
      }
    }
    
    console.log('\n📊 Full Response Fields:');
    console.log(`  ${JSON.stringify(data, null, 2)}`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

testScanCount();
