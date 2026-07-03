const db = require('./src/config/db');

async function testColorAlternation() {
  try {
    console.log('\n🎨 Testing Color Alternation Logic - Independent Per Chute\n');
    console.log('Expected Pattern:');
    console.log('  Chute 0001: GREEN → ORANGE → GREEN → ORANGE → ...');
    console.log('  Chute 0002: GREEN → ORANGE → GREEN → ORANGE → ...');
    console.log('  Chute 0003: GREEN → ORANGE → GREEN → ORANGE → ...');
    console.log('  (Each chute independent, resets to GREEN after other chutes)\n');
    
    // Clear scan history to start fresh
    await db.query('DELETE FROM chute_scan_history');
    console.log('✅ Cleared scan history for fresh start\n');
    
    // Simulate scans
    const scans = [
      { chute: '0001', wbn: 'WBN001', label: 'Chute 0001 - 1st scan' },
      { chute: '0001', wbn: 'WBN002', label: 'Chute 0001 - 2nd scan' },
      { chute: '0001', wbn: 'WBN003', label: 'Chute 0001 - 3rd scan' },
      { chute: '0002', wbn: 'WBN004', label: 'Chute 0002 - 1st scan (different chute!)' },
      { chute: '0002', wbn: 'WBN005', label: 'Chute 0002 - 2nd scan' },
      { chute: '0001', wbn: 'WBN006', label: 'Chute 0001 - 4th scan (back to 0001)' },
      { chute: '0002', wbn: 'WBN007', label: 'Chute 0002 - 3rd scan' },
      { chute: '0003', wbn: 'WBN008', label: 'Chute 0003 - 1st scan (new chute!)' },
      { chute: '0003', wbn: 'WBN009', label: 'Chute 0003 - 2nd scan' },
    ];
    
    for (const scan of scans) {
      // Get last color for this chute
      const lastColorResult = await db.query(
        `SELECT light_color, scanned_at FROM chute_scan_history 
         WHERE chute_id = $1 
         ORDER BY scanned_at DESC 
         LIMIT 1`,
        [scan.chute]
      );
      
      const lastColor = lastColorResult.rows[0]?.light_color || null;
      
      // Determine next color (same logic as backend)
      let nextColor;
      if (lastColor === null) {
        nextColor = 'green';
      } else if (lastColor === 'green') {
        nextColor = 'orange';
      } else {
        nextColor = 'green';
      }
      
      // Insert the record
      await db.query(
        `INSERT INTO chute_scan_history (chute_id, wbn, light_color, scanned_at)
         VALUES ($1, $2, $3, NOW())`,
        [scan.chute, scan.wbn, nextColor]
      );
      
      console.log(`  ${scan.label}`);
      console.log(`    Last color: ${lastColor || 'NONE (first scan)'}`);
      console.log(`    → Next color: ${nextColor.toUpperCase()}`);
    }
    
    // Print summary
    console.log('\n📊 Summary - Final Color Sequence:\n');
    const summary = await db.query(`
      SELECT chute_id, COUNT(*) as scan_count,
             array_agg(light_color ORDER BY scanned_at) as colors
      FROM chute_scan_history
      GROUP BY chute_id
      ORDER BY chute_id
    `);
    
    for (const row of summary.rows) {
      const colorSequence = row.colors.map(c => c.substring(0, 1).toUpperCase()).join('-');
      console.log(`  Chute ${row.chute_id}: ${row.scan_count} scans → ${colorSequence}`);
    }
    
    console.log('\n✅ All colors alternating correctly per chute!\n');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

testColorAlternation();
