#!/usr/bin/env node

const axios = require("axios");

const BASE_URL = "http://localhost:3000";
const TEST_WBN = "1490836683483884";

console.log("================================================================================");
console.log("SIMPLE POST TIMING TEST");
console.log("================================================================================\n");

async function testPostRequest() {
  console.log(`🔍 Testing POST /api/shipments with WBN: ${TEST_WBN}\n`);

  try {
    const startTime = process.hrtime.bigint();

    const response = await axios.post(`${BASE_URL}/api/shipments`, {
      wbn: TEST_WBN,
    });

    const endTime = process.hrtime.bigint();
    const duration = Number(endTime - startTime) / 1_000_000;

    console.log(`✅ Request completed in: ${duration.toFixed(2)}ms\n`);

    console.log("Response data:");
    console.log(JSON.stringify(response.data, null, 2));

    console.log("\n" + "═".repeat(80));
    console.log(`TOTAL TIME FOR SCAN: ${duration.toFixed(0)}ms`);
    console.log("═".repeat(80));

    process.exit(0);
  } catch (error) {
    console.error("❌ Error:", error.message);
    if (error.response) {
      console.error("Response:", error.response.data);
    }
    process.exit(1);
  }
}

testPostRequest();
