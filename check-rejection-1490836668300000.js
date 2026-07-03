/**
 * Check rejection records for WBN 1490836668300000
 */

const pool = require("./src/config/db");

async function checkRejectionRecords() {
  const wbn = "1490836668300000";

  console.log("\n📋 CHECKING REJECTION RECORDS FOR WBN:", wbn);
  console.log("═".repeat(80));

  try {
    // Check rejection_records table
    const rejectionResult = await pool.query(
      `SELECT * FROM rejection_records WHERE wbn = $1 ORDER BY created_at DESC LIMIT 5`,
      [wbn]
    );

    if (rejectionResult.rows.length === 0) {
      console.log("   ❌ No rejection records found");
    } else {
      console.log(`   ✅ Found ${rejectionResult.rows.length} rejection record(s):`);
      rejectionResult.rows.forEach((row) => {
        console.log(`
   WBN: ${row.wbn}
   Reason: ${row.reason}
   Status: ${row.status}
   Created: ${row.created_at}
   Payload: ${JSON.stringify(row.payload, null, 2)}
   `);
      });
    }

    // Also check if any shipment exists (in case it was created after rejection)
    console.log("\n2️⃣  Checking if shipment exists in shipments table...");
    const shipmentResult = await pool.query(
      "SELECT wbn, st, cn, rcn, chute_id, reason, sorted FROM shipments WHERE wbn = $1 LIMIT 1",
      [wbn]
    );

    if (shipmentResult.rows.length > 0) {
      console.log("   ✅ Shipment found:");
      console.log(JSON.stringify(shipmentResult.rows[0], null, 2));
    } else {
      console.log("   ❌ Shipment not in database");
    }

  } catch (error) {
    console.error("❌ Error:", error.message);
  } finally {
    process.exit(0);
  }
}

checkRejectionRecords();
