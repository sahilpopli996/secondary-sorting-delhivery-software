/**
 * Direct test of wtagtest integration
 * Sends NODE:0002-0002|ACTION:TURNON directly
 * Usage: node test-node-2-direct.js
 */

require("dotenv").config();
const WTagTestClient = require("./src/services/wtagtestClient");

async function testDirectSend() {
  console.log("🧪 Testing wtagtest with Node 2~2 (chute_id: 0002)");
  console.log("━".repeat(60));

  const client = new WTagTestClient(
    process.env.WTAGTEST_IP || "10.0.50.100",
    parseInt(process.env.WTAGTEST_PORT || "9002"),
    parseInt(process.env.WTAGTEST_TIMEOUT || "5000")
  );

  try {
    console.log("\n📤 Sending command: NODE:0002-0002|ACTION:TURNON");
    console.log(`   Target: ${process.env.WTAGTEST_IP || "10.0.50.100"}:${process.env.WTAGTEST_PORT || "9002"}\n`);

    const result = await client.sendWithRetry("0002", 2);

    console.log("\n✅ SUCCESS!");
    console.log("━".repeat(60));
    console.log(`Node Value Sent: ${result.nodeValue}`);
    console.log(`Response: ${result.message}`);
    console.log(`Attempts: ${result.attempts}`);
    console.log(`Success: ${result.success}`);
    console.log("━".repeat(60));
    console.log("\n✅ wtagtest API endpoint is working correctly!");

  } catch (err) {
    console.error("\n❌ FAILED!");
    console.error("━".repeat(60));
    console.error(`Error: ${err.error || err.message || err}`);
    console.error(`Node Value: ${err.nodeValue}`);
    console.error("━".repeat(60));
    console.error("\n❌ Unable to connect to wtagtest. Check:");
    console.error("   1. wtagtest service is running at 10.0.50.100:9002");
    console.error("   2. Network connectivity to the wtagtest device");
    console.error("   3. WTAGTEST_IP and WTAGTEST_PORT in .env file");
  }
}

testDirectSend();
