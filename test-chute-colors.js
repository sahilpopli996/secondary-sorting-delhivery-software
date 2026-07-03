#!/usr/bin/env node

const axios = require("axios");

const BASE_URL = "http://localhost:3000";

// Test WBNs that should resolve to same chute (0009)
const TEST_WBNS = [
  "1490836635106151", // First scan - should be green
  "1490836683483884", // Second scan - should be orange
  "1490836685051070", // Third scan - should be green
  "1490836688599845", // Fourth scan - should be orange
  "1490836635106151", // Rescan first WBN - should keep green, no increment
];

console.log("================================================================================");
console.log("TEST: CHUTE SCAN TRACKING WITH ALTERNATING COLORS");
console.log("================================================================================\n");

async function testScan(wbn, index) {
  try {
    console.log(`\n📤 TEST #${index + 1}: Scanning WBN ${wbn}...`);

    const response = await axios.post(`${BASE_URL}/api/shipments`, { wbn });

    const data = response.data;
    console.log(`   ✅ Chute ID: ${data.chute_id}`);
    console.log(`   🎨 Light Color: ${data.light_color?.toUpperCase() || "N/A"}`);
    console.log(`   🔢 Scan Count: ${data.scan_count || "N/A"}`);
    console.log(`   🆕 First Scan: ${data.is_first_scan}`);

    return {
      wbn,
      chuteId: data.chute_id,
      lightColor: data.light_color,
      scanCount: data.scan_count,
      isFirstScan: data.is_first_scan,
    };
  } catch (error) {
    console.log(`   ❌ Error: ${error.response?.data?.message || error.message}`);
    return null;
  }
}

async function main() {
  const results = [];

  for (let i = 0; i < TEST_WBNS.length; i++) {
    const result = await testScan(TEST_WBNS[i], i);
    if (result) results.push(result);
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  console.log("\n" + "═".repeat(80));
  console.log("📊 SUMMARY");
  console.log("═".repeat(80) + "\n");

  // Group by chute
  const byChute = {};
  results.forEach((r) => {
    if (!byChute[r.chuteId]) byChute[r.chuteId] = [];
    byChute[r.chuteId].push(r);
  });

  Object.entries(byChute).forEach(([chuteId, scans]) => {
    console.log(`Chute ${chuteId}:`);
    scans.forEach((scan, i) => {
      if (scan.lightColor) {
        const colorEmoji = scan.lightColor === "green" ? "🟢" : "🟠";
        console.log(
          `  ${i + 1}. WBN: ${scan.wbn.padEnd(20)} → ${colorEmoji} ${scan.lightColor.toUpperCase().padEnd(6)} (Count: ${scan.scanCount}, First: ${scan.isFirstScan})`
        );
      } else {
        console.log(`  ${i + 1}. WBN: ${scan.wbn.padEnd(20)} → ❓ NO CHUTE`);
      }
    });
  });

  console.log("\n✅ Expected Pattern for Chute 0009:");
  console.log("  1. 🟢 GREEN (Count 1, First: true)");
  console.log("  2. 🟠 ORANGE (Count 2, First: true)");
  console.log("  3. 🟢 GREEN (Count 3, First: true)");
  console.log("  4. 🟠 ORANGE (Count 4, First: true)");
  console.log("  5. 🟢 GREEN (Count 1, First: false) - Same WBN, no increment");

  process.exit(0);
}

main();
