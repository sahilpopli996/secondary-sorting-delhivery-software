#!/usr/bin/env node
/**
 * PTL Diagnostic Check Script
 * Helps identify issues with PTL activation failures
 * Run: node ptl-diagnostic-check.js [optional-chute-id]
 */

const db = require("./src/config/db");
const net = require("net");

const CONTROLLER_IP = "10.0.50.100";
const CONTROLLER_PORT = 4660;

async function runDiagnostics(chuteId = null) {
  console.log(`\n╔════════════════════════════════════════════════════════════════╗`);
  console.log(`║               PTL DIAGNOSTIC CHECK - DETAILED REPORT             ║`);
  console.log(`║                        ${new Date().toISOString()}                   ║`);
  console.log(`╚════════════════════════════════════════════════════════════════╝\n`);

  // ─── 1. Database Connectivity ─────────────────────────────────────────
  console.log(`\n📋 CHECK 1: Database Connectivity`);
  console.log(`${'─'.repeat(70)}`);
  
  try {
    const result = await db.query("SELECT NOW() as current_time");
    console.log(`✅ Database connection successful`);
    console.log(`   Current time: ${result.rows[0].current_time}`);
  } catch (err) {
    console.error(`❌ Database connection failed:`, err.message);
    return;
  }

  // ─── 2. PTL IDs Table Structure ────────────────────────────────────────
  console.log(`\n📋 CHECK 2: PTL IDs Table Structure`);
  console.log(`${'─'.repeat(70)}`);
  
  try {
    const tableInfo = await db.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'ptl_ids'
      ORDER BY ordinal_position
    `);
    
    if (tableInfo.rows.length === 0) {
      console.error(`❌ ptl_ids table does not exist!`);
    } else {
      console.log(`✅ PTL IDs table structure:`);
      tableInfo.rows.forEach(col => {
        console.log(`   • ${col.column_name.padEnd(20)} ${col.data_type.padEnd(15)} ${col.is_nullable === 'NO' ? '[NOT NULL]' : '[nullable]'}`);
      });
    }
  } catch (err) {
    console.error(`❌ Error reading table structure:`, err.message);
  }

  // ─── 3. PTL Records Count ──────────────────────────────────────────────
  console.log(`\n📋 CHECK 3: PTL Records in Database`);
  console.log(`${'─'.repeat(70)}`);
  
  try {
    const recordCount = await db.query(`SELECT COUNT(*) as count FROM ptl_ids`);
    const totalRecords = recordCount.rows[0].count;
    console.log(`✅ Total PTL records: ${totalRecords}`);
    
    if (totalRecords > 0) {
      const sampleRecords = await db.query(`
        SELECT ptl_id, bag_code, awb_count, destination, first_drop, sealed_at
        FROM ptl_ids
        ORDER BY created_at DESC
        LIMIT 5
      `);
      
      console.log(`\n   Recent PTL records:`);
      sampleRecords.rows.forEach((row, idx) => {
        console.log(`   ${idx + 1}. Chute ${String(row.ptl_id).padEnd(6)} | Bag: ${String(row.bag_code || 'N/A').padEnd(12)} | AWBs: ${String(row.awb_count).padEnd(3)} | Sealed: ${row.sealed_at ? '✓' : '✗'}`);
      });
    }
  } catch (err) {
    console.error(`❌ Error querying PTL records:`, err.message);
  }

  // ─── 4. Shipments Table Sample ────────────────────────────────────────
  console.log(`\n📋 CHECK 4: Shipments by Chute (Sample)`);
  console.log(`${'─'.repeat(70)}`);
  
  try {
    const shipmentsByChuteCount = await db.query(`
      SELECT chute_id, COUNT(*) as count
      FROM shipments
      WHERE chute_id IS NOT NULL
      GROUP BY chute_id
      ORDER BY count DESC
      LIMIT 10
    `);
    
    if (shipmentsByChuteCount.rows.length === 0) {
      console.warn(`⚠️  No shipments with chute_id found`);
    } else {
      console.log(`✅ Top 10 chutes by shipment count:`);
      shipmentsByChuteCount.rows.forEach((row, idx) => {
        console.log(`   ${idx + 1}. Chute ${String(row.chute_id).padEnd(6)} → ${row.count} shipments`);
      });
    }
  } catch (err) {
    console.error(`❌ Error querying shipments:`, err.message);
  }

  // ─── 5. Specific Chute Check ──────────────────────────────────────────
  if (chuteId) {
    console.log(`\n📋 CHECK 5: Specific Chute Analysis (${chuteId})`);
    console.log(`${'─'.repeat(70)}`);
    
    try {
      // Check ptl_ids
      const ptlCheck = await db.query(
        `SELECT * FROM ptl_ids WHERE ptl_id = $1`,
        [chuteId]
      );
      
      if (ptlCheck.rows.length > 0) {
        const ptlRecord = ptlCheck.rows[0];
        console.log(`✅ PTL record found in ptl_ids:`);
        console.log(`   • PTL ID: ${ptlRecord.ptl_id}`);
        console.log(`   • Bag Code: ${ptlRecord.bag_code || 'N/A'}`);
        console.log(`   • AWB Count: ${ptlRecord.awb_count}`);
        console.log(`   • Destination: ${ptlRecord.destination || 'N/A'}`);
        console.log(`   • First Drop: ${ptlRecord.first_drop || 'N/A'}`);
        console.log(`   • Sealed At: ${ptlRecord.sealed_at || 'Not sealed'}`);
      } else {
        console.warn(`⚠️  No PTL record found in ptl_ids for chute ${chuteId}`);
      }
      
      // Check shipments
      const shipmentCheck = await db.query(
        `SELECT COUNT(*) as count, 
                COUNT(CASE WHEN chute_id = $1 THEN 1 END) as chute_matched
         FROM shipments WHERE wbn IS NOT NULL LIMIT 1000`,
        [chuteId]
      );
      
      const shipmentCount = shipmentCheck.rows[0].chute_matched;
      console.log(`\n✅ Shipments in database:`);
      console.log(`   • Total shipments: ${shipmentCheck.rows[0].count}`);
      console.log(`   • Shipments with chute_id="${chuteId}": ${shipmentCount}`);
      
      if (shipmentCount > 0) {
        const sampleShipments = await db.query(
          `SELECT wbn, st, chute_id, created_at
           FROM shipments
           WHERE chute_id = $1
           ORDER BY created_at DESC
           LIMIT 5`,
          [chuteId]
        );
        
        console.log(`\n   Recent shipments for this chute:`);
        sampleShipments.rows.forEach((row, idx) => {
          console.log(`   ${idx + 1}. WBN: ${row.wbn} | Status: ${row.st}`);
        });
      }
      
    } catch (err) {
      console.error(`❌ Error analyzing chute:`, err.message);
    }
  }

  // ─── 6. Hardware Connectivity ──────────────────────────────────────────
  console.log(`\n📋 CHECK 6: Hardware Connectivity (${CONTROLLER_IP}:${CONTROLLER_PORT})`);
  console.log(`${'─'.repeat(70)}`);
  
  const hwConnectivity = await testHardwareConnectivity();
  if (hwConnectivity.success) {
    console.log(`✅ Hardware is reachable`);
    console.log(`   Connected to: ${CONTROLLER_IP}:${CONTROLLER_PORT}`);
  } else {
    console.error(`❌ Hardware is NOT reachable`);
    console.error(`   Error: ${hwConnectivity.error}`);
    console.log(`\n   🔧 Troubleshooting steps:`);
    console.log(`      1. Check if PTL hardware (AT500 controller) is powered ON`);
    console.log(`      2. Verify IP address is correct: ${CONTROLLER_IP}`);
    console.log(`      3. Verify port is correct: ${CONTROLLER_PORT}`);
    console.log(`      4. Check network connectivity (ping ${CONTROLLER_IP})`);
    console.log(`      5. Check firewall rules`);
    console.log(`      6. Restart the hardware if needed`);
  }

  // ─── 7. Recommendation ────────────────────────────────────────────────
  console.log(`\n📋 CHECK 7: Summary & Recommendations`);
  console.log(`${'─'.repeat(70)}`);
  
  if (hwConnectivity.success) {
    console.log(`✅ Hardware connectivity is OK`);
    if (chuteId) {
      console.log(`✅ You can try scanning WBN again for chute ${chuteId}`);
    }
  } else {
    console.log(`❌ Hardware is offline or unreachable`);
    console.log(`   PTL activation will fail until hardware is restored`);
  }

  console.log(`\n${'═'.repeat(70)}\n`);
}

function testHardwareConnectivity() {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(5000);
    
    socket.connect(CONTROLLER_PORT, CONTROLLER_IP, () => {
      socket.destroy();
      resolve({ success: true });
    });
    
    socket.on("timeout", () => {
      socket.destroy();
      resolve({ success: false, error: "Connection timeout (5s)" });
    });
    
    socket.on("error", (err) => {
      resolve({ success: false, error: `${err.code}: ${err.message}` });
    });
  });
}

// Main execution
const chuteIdArg = process.argv[2];
runDiagnostics(chuteIdArg).then(() => {
  process.exit(0);
}).catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});
