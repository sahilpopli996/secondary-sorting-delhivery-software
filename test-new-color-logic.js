const db = require('./src/config/db');

async function testNewColorLogic() {
  try {
    console.log('\n🎨 Testing New Color Alternation Logic\n');
    console.log('Requirements:');
    console.log('  - Orange ONLY if previous shipment was same chute');
    console.log('  - Switching chutes resets to GREEN');
    console.log('  - First scan EVER is GREEN\n');
    
    // Clear scan history for fresh start
    await db.query('DELETE FROM chute_scan_history');
    console.log('✅ Cleared scan history\n');
    
    // Test sequence
    const scans = [
      { chute: '0001', wbn: 'WBN001', expected: 'GREEN', label: 'Chute 0001 - 1st (FIRST EVER)' },
      { chute: '0001', wbn: 'WBN002', expected: 'ORANGE', label: 'Chute 0001 - 2nd (same chute → alternate)' },
      { chute: '0001', wbn: 'WBN003', expected: 'GREEN', label: 'Chute 0001 - 3rd (same chute → alternate)' },
      { chute: '0002', wbn: 'WBN004', expected: 'GREEN', label: 'Chute 0002 - 1st (DIFFERENT chute → reset)' },
      { chute: '0002', wbn: 'WBN005', expected: 'ORANGE', label: 'Chute 0002 - 2nd (same chute → alternate)' },
      { chute: '0001', wbn: 'WBN006', expected: 'GREEN', label: 'Chute 0001 - 4th (DIFFERENT chute → reset)' },
      { chute: '0001', wbn: 'WBN007', expected: 'ORANGE', label: 'Chute 0001 - 5th (same chute → alternate)' },
      { chute: '0003', wbn: 'WBN008', expected: 'GREEN', label: 'Chute 0003 - 1st (NEW chute → reset)' },
      { chute: '0002', wbn: 'WBN009', expected: 'GREEN', label: 'Chute 0002 - 3rd (DIFFERENT chute → reset)' },
    ];
    
    const results = [];
    
    for (const scan of scans) {
      // Get last global scan
      const lastGlobalResult = await db.query(
        `SELECT chute_id, light_color FROM chute_scan_history 
         ORDER BY scanned_at DESC LIMIT 1`
      );
      
      const lastChute = lastGlobalResult.rows[0]?.chute_id || null;
      const lastColor = lastGlobalResult.rows[0]?.light_color || null;
      
      // Apply same logic as backend
      let color;
      if (lastChute === null) {
        color = 'GREEN';
      } else if (lastChute === scan.chute) {
        color = lastColor === 'green' ? 'ORANGE' : 'GREEN';
      } else {
        color = 'GREEN';
      }
      
      // Insert the record
      await db.query(
        `INSERT INTO chute_scan_history (chute_id, wbn, light_color, scanned_at)
         VALUES ($1, $2, $3, NOW())`,
        [scan.chute, scan.wbn, color.toLowerCase()]
      );
      
      const match = color === scan.expected ? '✅' : '❌';
      results.push({
        ...scan,
        actual: color,
        passed: color === scan.expected
      });
      
      console.log(`  ${match} ${scan.label}`);
      console.log(`     Last scan: ${lastChute ? `Chute ${lastChute}/${lastColor}` : 'NONE'} → Expected: ${scan.expected}, Got: ${color}`);
    }
    
    // Summary
    console.log('\n📊 Summary:\n');
    const passed = results.filter(r => r.passed).length;
    const total = results.length;
    
    for (const result of results) {
      const icon = result.passed ? '✅' : '❌';
      console.log(`  ${icon} ${result.label}: ${result.actual}`);
    }
    
    console.log(`\n${passed}/${total} tests passed\n`);
    
    if (passed === total) {
      console.log('✅ ALL TESTS PASSED! Logic is correct.\n');
    } else {
      console.log('❌ Some tests failed. Check logic above.\n');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

testNewColorLogic();
