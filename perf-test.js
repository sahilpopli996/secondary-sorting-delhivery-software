/**
 * Performance Testing Script
 * Measures scan-to-light activation time with detailed breakdown
 * WBN: 1490836683483884
 */

const axios = require("axios");

const WBN = "1490836683483884";
const BACKEND_URL = "http://localhost:3000";

// Timing tracker
const timings = {
  totalStart: null,
  scanStart: null,
  scanEnd: null,
  ptlStart: null,
  ptlEnd: null,
  totalEnd: null,
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const formatTime = (ms) => {
  if (ms < 1000) {
    return `${ms.toFixed(2)}ms`;
  }
  return `${(ms / 1000).toFixed(2)}s`;
};

async function runTest() {
  console.log("\n" + "=".repeat(70));
  console.log("SHIPMENT SCAN PERFORMANCE TEST");
  console.log("=".repeat(70));
  console.log(`\nWBN: ${WBN}`);
  console.log(`Backend URL: ${BACKEND_URL}`);
  console.log(`Test Start Time: ${new Date().toISOString()}`);
  console.log("\n" + "-".repeat(70));

  // ==================== STEP 1: POST /api/shipments ====================
  console.log("\n📍 STEP 1: Scanning shipment (POST /api/shipments)...");

  timings.totalStart = Date.now();
  timings.scanStart = Date.now();

  let chuteId = null;
  let scanResponse = null;

  try {
    scanResponse = await axios.post(`${BACKEND_URL}/api/shipments`, {
      wbn: WBN,
      oid: `ORD-${WBN}`,
      cn: "General Hub",
      pin: "000000",
      cl: "Amazon",
      mot: "E",
      st: "UD",
      rcn: "General Hub",
    });

    timings.scanEnd = Date.now();
    const scanTime = timings.scanEnd - timings.scanStart;

    console.log(`✅ Scan Response Received`);
    console.log(`   Status: ${scanResponse.status}`);
    console.log(`   Success: ${scanResponse.data.success}`);
    console.log(`   Chute ID: ${scanResponse.data.chute_id || "NONE"}`);
    console.log(`   Reason: ${scanResponse.data.reason || "N/A"}`);
    console.log(`   Status: ${scanResponse.data.status || "N/A"}`);
    console.log(`\n   ⏱️  Scan Time: ${formatTime(scanTime)}`);

    chuteId = scanResponse.data.chute_id;

    // Show response breakdown
    console.log("\n   Response Details:");
    console.log(`   - Payload size: ${JSON.stringify(scanResponse.data).length} bytes`);
    console.log(`   - Fields: ${Object.keys(scanResponse.data).join(", ")}`);
  } catch (err) {
    timings.scanEnd = Date.now();
    const scanTime = timings.scanEnd - timings.scanStart;

    console.log(`❌ Scan Failed`);
    console.log(`   Error: ${err.message}`);
    console.log(`   Status Code: ${err.response?.status}`);
    console.log(`   Time: ${formatTime(scanTime)}`);
    console.log("\nCannot proceed to PTL activation without valid chute_id");
    return;
  }

  // ==================== STEP 2: POST /api/ptl/activate ====================
  if (!chuteId) {
    console.log("\n❌ No chute_id found in response. PTL activation skipped.");
    return;
  }

  console.log("\n" + "-".repeat(70));
  console.log(`\n📍 STEP 2: Activating PTL light (POST /api/ptl/activate)...`);
  console.log(`   Chute ID: ${chuteId}`);

  timings.ptlStart = Date.now();

  try {
    const ptlResponse = await axios.post(`${BACKEND_URL}/api/ptl/activate`, {
      chuteId: chuteId,
    });

    timings.ptlEnd = Date.now();
    const ptlTime = timings.ptlEnd - timings.ptlStart;

    console.log(`✅ PTL Activation Response Received`);
    console.log(`   Status: ${ptlResponse.status}`);
    console.log(`   Success: ${ptlResponse.data.success}`);
    console.log(`   Data: ${JSON.stringify(ptlResponse.data.data)}`);
    console.log(`\n   ⏱️  PTL Activation Time: ${formatTime(ptlTime)}`);
  } catch (err) {
    timings.ptlEnd = Date.now();
    const ptlTime = timings.ptlEnd - timings.ptlStart;

    console.log(`⚠️  PTL Activation Request Failed`);
    console.log(`   Error: ${err.message}`);
    console.log(`   Status Code: ${err.response?.status}`);
    console.log(`   Time: ${formatTime(ptlTime)}`);
    console.log(`   (Hardware may be unavailable or offline)`);
  }

  timings.totalEnd = Date.now();

  // ==================== SUMMARY ====================
  console.log("\n" + "=".repeat(70));
  console.log("TIMING BREAKDOWN");
  console.log("=".repeat(70));

  const scanTime = timings.scanEnd - timings.scanStart;
  const ptlTime = timings.ptlEnd - timings.ptlStart;
  const totalTime = timings.totalEnd - timings.totalStart;

  console.log(`\n📊 Step-by-Step Breakdown:\n`);
  console.log(`1️⃣  SCAN PHASE (POST /api/shipments)`);
  console.log(`    Time: ${formatTime(scanTime)}`);
  console.log(`    └─ Includes: WBN validation, DB lookup, API call, chute resolution, DB update`);

  console.log(`\n2️⃣  PTL ACTIVATION PHASE (POST /api/ptl/activate)`);
  console.log(`    Time: ${formatTime(ptlTime)}`);
  console.log(`    └─ Includes: AT500 connection, light control, display update`);

  console.log(`\n3️⃣  OVERHEAD (network, serialization, etc.)`);
  console.log(`    Time: ${formatTime(totalTime - scanTime - ptlTime)}`);

  console.log(`\n${"=".repeat(70)}`);
  console.log(`🚀 TOTAL TIME (Barcode Scan → Light On): ${formatTime(totalTime)}`);
  console.log(`${"=".repeat(70)}\n`);

  // ==================== ANALYSIS ====================
  console.log("📈 ANALYSIS:\n");

  const scanPercent = ((scanTime / totalTime) * 100).toFixed(1);
  const ptlPercent = ((ptlTime / totalTime) * 100).toFixed(1);
  const overheadPercent = (
    ((totalTime - scanTime - ptlTime) / totalTime) *
    100
  ).toFixed(1);

  console.log(`Time Distribution:`);
  console.log(`  Scan Phase:         ${scanPercent}% (${formatTime(scanTime)})`);
  console.log(`  PTL Phase:          ${ptlPercent}% (${formatTime(ptlTime)})`);
  console.log(`  Overhead/Network:   ${overheadPercent}% (${formatTime(
    totalTime - scanTime - ptlTime
  )})`);

  // Bottleneck identification
  console.log(`\n🔍 Bottleneck Analysis:`);
  if (scanTime > ptlTime * 1.5) {
    console.log(
      `  ⚠️  SCAN PHASE is the bottleneck (${scanPercent}% of total time)`
    );
    console.log(
      `     - Check if API call to Delhivery is slow (cache should help on retries)`
    );
    console.log(`     - DB lookups should be <100ms with optimizations`);
    console.log(`     - Chute resolution should be <10ms (config cache)`);
  } else if (ptlTime > scanTime * 1.5) {
    console.log(
      `  ⚠️  PTL ACTIVATION is the bottleneck (${ptlPercent}% of total time)`
    );
    console.log(`     - AT500 hardware communication delay`);
    console.log(`     - Network latency to PTL hardware`);
    console.log(`     - Consider PTL timeout settings`);
  } else {
    console.log(`  ✅ Time is well-distributed between phases`);
  }

  // Performance target
  console.log(`\n🎯 Performance Target: <500ms`);
  if (totalTime < 500) {
    console.log(`   ✅ GOAL ACHIEVED! (${formatTime(totalTime)})`);
  } else if (totalTime < 1000) {
    console.log(`   ⚠️  ACCEPTABLE (${formatTime(totalTime)}) - Close to target`);
  } else if (totalTime < 2000) {
    console.log(`   ❌ SLOW (${formatTime(totalTime)}) - 4x target`);
  } else {
    console.log(`   ❌ VERY SLOW (${formatTime(totalTime)}) - 4-10x target`);
  }

  // Optimization suggestions
  console.log(`\n💡 Optimization Notes:`);
  console.log(
    `   - First scan: May take 2-3s due to API call (Delhivery network latency)`
  );
  console.log(`   - Repeat scans: Should be <500ms (API response cached)`);
  console.log(
    `   - PTL hardware: Typically 0.5-1s (network/hardware dependent)`
  );
  console.log(`   - Run test multiple times to see cache benefit`);

  console.log("\n" + "=".repeat(70));
  console.log(`Test completed at ${new Date().toISOString()}\n`);
}

// Run the test
runTest().catch((err) => {
  console.error("\n❌ Test Error:", err.message);
  process.exit(1);
});
