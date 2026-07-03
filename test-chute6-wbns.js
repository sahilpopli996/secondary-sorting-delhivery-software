const db = require('./src/config/db');

async function testChute6Logic() {
  console.log('\n🧪 TESTING CHUTE 6 WITH YOUR WBNs\n');
  
  try {
    const chuteId = '0006';
    const wbns = [
      '1490836669297290',
      '1490836685184700',
      '1490836685609110'
    ];

    // First, clear all data for chute 6 to start fresh
    console.log('🗑️  Clearing existing data for Chute 6...');
    await db.query('DELETE FROM chute_scan_history WHERE chute_id = $1', [chuteId]);
    await db.query('DELETE FROM chute_totals WHERE chute_id = $1', [chuteId]);
    console.log('✅ Cleared\n');

    // Now test the logic
    console.log('📊 Testing scan sequence:\n');

    for (let i = 0; i < wbns.length; i++) {
      const wbn = wbns[i];
      const num = i + 1;

      // Simulate what trackChuteScans does
      // 1. Check if WBN already scanned
      const existing = await db.query(
        'SELECT * FROM chute_scan_history WHERE chute_id = $1 AND wbn = $2',
        [chuteId, wbn]
      );

      if (existing.rows.length > 0) {
        console.log(`❌ WBN ${wbn} already in DB - should return same color`);
        continue;
      }

      // 2. Get current total
      let chuteTotal = await db.query(
        'SELECT total_scans FROM chute_totals WHERE chute_id = $1',
        [chuteId]
      );

      let totalScans = 0;
      if (chuteTotal.rows.length > 0) {
        totalScans = chuteTotal.rows[0].total_scans;
      }

      // 3. Increment
      totalScans += 1;

      // 4. Calculate color
      const lightColor = totalScans % 2 === 1 ? 'green' : 'orange';
      
      console.log(`  Scan ${num}:`);
      console.log(`    WBN: ${wbn}`);
      console.log(`    Count: ${totalScans}`);
      console.log(`    Color: ${lightColor} ${lightColor === 'green' ? '🟢' : '🟠'}`);
      console.log(`    Code: ${lightColor === 'green' ? '0x01' : '0x02'}`);

      // 5. Insert or update
      if (chuteTotal.rows.length === 0) {
        // Create new
        await db.query(
          'INSERT INTO chute_totals (chute_id, total_scans, last_updated) VALUES ($1, $2, NOW())',
          [chuteId, totalScans]
        );
      } else {
        // Update existing
        await db.query(
          'UPDATE chute_totals SET total_scans = $1, last_updated = NOW() WHERE chute_id = $2',
          [totalScans, chuteId]
        );
      }

      // Insert into history
      await db.query(
        `INSERT INTO chute_scan_history (chute_id, wbn, scan_count, light_color, is_first_scan, scanned_at)
         VALUES ($1, $2, $3, $4, TRUE, NOW())`,
        [chuteId, wbn, totalScans, lightColor]
      );

      console.log();
    }

    // Verify what's in the database
    console.log('\n✅ DATABASE VERIFICATION:\n');
    const historyData = await db.query(
      'SELECT wbn, scan_count, light_color FROM chute_scan_history WHERE chute_id = $1 ORDER BY scan_count',
      [chuteId]
    );

    console.log(`Chute ${chuteId} scans:`);
    historyData.rows.forEach(row => {
      const emoji = row.light_color === 'green' ? '🟢' : '🟠';
      const code = row.light_color === 'green' ? '0x01' : '0x02';
      console.log(`  Count ${row.scan_count}: ${row.wbn} → ${row.light_color} ${emoji} (${code})`);
    });

    const totalData = await db.query(
      'SELECT total_scans FROM chute_totals WHERE chute_id = $1',
      [chuteId]
    );

    if (totalData.rows.length > 0) {
      console.log(`\n  Total scans for Chute ${chuteId}: ${totalData.rows[0].total_scans}`);
    }

    console.log('\n✅ TEST COMPLETE');
    process.exit(0);

  } catch (err) {
    console.error('❌ Error:', err.message);
    console.error(err);
    process.exit(1);
  }
}

testChute6Logic();
