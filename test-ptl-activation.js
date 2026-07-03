const axios = require('axios');

async function testPtlActivation() {
  console.log('\n🎬 TESTING PTL HARDWARE ACTIVATION WITH COLOR ALTERNATION\n');
  
  try {
    const BACKEND_URL = 'http://localhost:3000/api';

    const testWBNs = [
      '1490836669297290',
      '1490836685184700',
      '1490836685609110'
    ];

    console.log('📤 Scanning shipments and activating PTL...\n');

    for (let i = 0; i < testWBNs.length; i++) {
      const wbn = testWBNs[i];
      console.log(`\n${i + 1}️⃣  SCAN ${i + 1}: ${wbn}`);
      console.log('═'.repeat(60));

      try {
        const response = await axios.post(`${BACKEND_URL}/shipments`, {
          barcodes: [wbn]
        }, { timeout: 8000 });

        const {chute_id, light_color, scan_count, success, status} = response.data;
        
        if (!success || status === 'REJECTED') {
          console.log(`⚠️  Status: ${status} (${response.data.reason || 'Unknown'})`);
          continue;
        }

        console.log(`✅ Status: ${status}`);
        console.log(`   Chute ID: ${chute_id}`);
        console.log(`   Scan Count: ${scan_count}`);
        console.log(`   Light Color: ${light_color.toUpperCase()}`);
        
        // Show expected hardware code
        const hwCode = light_color === 'green' ? '0x01' : '0x02';
        const emoji = light_color === 'green' ? '🟢' : '🟠';
        console.log(`   Hardware: ${emoji} ${hwCode}`);
        console.log(`\n   ⏳ PTL hardware activated asynchronously...`);

      } catch (err) {
        console.log(`   ❌ Error: ${err.message}`);
      }
      
      // Wait between scans to see PTL activation
      console.log('   ⏳ Waiting 3 seconds for PTL to respond...\n');
      await new Promise(r => setTimeout(r, 3000));
    }

    console.log('\n' + '═'.repeat(60));
    console.log('✅ TEST COMPLETE\n');
    console.log('Expected PTL behavior:');
    console.log('  • Scan 1: 🟢 GREEN LED turns on');
    console.log('  • Scan 2: 🟠 ORANGE LED turns on');
    console.log('  • Scan 3: 🟢 GREEN LED turns on\n');

    process.exit(0);

  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

testPtlActivation();
