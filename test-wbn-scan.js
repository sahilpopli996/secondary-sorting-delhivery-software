/**
 * Test script to simulate scanning WBN 1490836668300000
 * and trace through the shipmentService logic
 */

const { handleScannedShipment } = require("./src/services/shipmentService");

async function testScan() {
  const wbn = "1490836668300000";
  
  console.log("\n═══════════════════════════════════════════════════════════");
  console.log("🧪 TESTING WBN SCAN:", wbn);
  console.log("═══════════════════════════════════════════════════════════\n");

  // Simulate what shipmentController sends after my fix
  const shipment = {
    wbn: wbn,
    oid: `ORD-${wbn}`,
    cn: null,           // Changed from "General Hub"
    pin: "000000",
    cl: "Amazon",
    mot: "E",
    st: "UD",
    rcn: null,          // Changed from "General Hub"
    chute_id: null,
  };

  console.log("📦 Shipment object being sent to handleScannedShipment:");
  console.log(JSON.stringify(shipment, null, 2));
  console.log("\n");

  try {
    const result = await handleScannedShipment(shipment);
    
    console.log("\n✅ Result received:");
    console.log(JSON.stringify(result, null, 2));

    // Check the status
    if (result.chute_id && /^\d{4}$/.test(String(result.chute_id).trim())) {
      console.log("\n✅ SUCCESS: Chute ID resolved:", result.chute_id);
    } else {
      console.log("\n❌ FAILURE: No valid chute ID");
      console.log("   Status:", result.st);
      console.log("   Reason:", result.reason || "N/A");
    }

  } catch (error) {
    console.error("\n❌ Error:", error.message);
    console.error("Full error:", error);
  } finally {
    process.exit(0);
  }
}

testScan();
