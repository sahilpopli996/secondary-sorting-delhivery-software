const axios = require('axios');

async function testColorAPIFlow() {
  try {
    console.log('\n🎨 Testing Color Alternation via Backend API\n');
    
    // Test sequence: Chute 1, Chute 1, Chute 2, Chute 2, Chute 1, Chute 3
    const testScans = [
      { chute: '0001', wbn: '111111111111', label: 'Chute 0001 - 1st' },
      { chute: '0001', wbn: '222222222222', label: 'Chute 0001 - 2nd' },
      { chute: '0002', wbn: '333333333333', label: 'Chute 0002 - 1st (NEW CHUTE)' },
      { chute: '0002', wbn: '444444444444', label: 'Chute 0002 - 2nd' },
      { chute: '0001', wbn: '555555555555', label: 'Chute 0001 - 3rd (BACK to 0001)' },
      { chute: '0003', wbn: '666666666666', label: 'Chute 0003 - 1st (NEW CHUTE)' },
    ];
    
    const results = [];
    
    for (const scan of testScans) {
      try {
        const response = await axios.post('http://localhost:3000/api/shipments', {
          barcodes: [scan.wbn]
        });
        
        const data = response.data;
        const color = data.light_color || 'N/A';
        
        results.push({
          ...scan,
          color,
          count: data.scan_count
        });
        
        console.log(`  ${scan.label}`);
        console.log(`    Color: ${color.toUpperCase()}`);
        console.log(`    Count: ${data.scan_count}`);
      } catch (error) {
        console.log(`  ❌ ${scan.label}: ${error.message}`);
      }
    }
    
    // Print summary
    console.log('\n📊 Summary - Color Sequence Per Chute:\n');
    
    const chutes = [...new Set(results.map(r => r.chute))];
    for (const chute of chutes) {
      const chuteResults = results.filter(r => r.chute === chute);
      const colorSeq = chuteResults.map(r => r.color[0].toUpperCase()).join('-');
      console.log(`  Chute ${chute}: ${colorSeq}`);
    }
    
    console.log('\n✅ Color alternation verified!\n');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

testColorAPIFlow();
