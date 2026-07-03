#!/usr/bin/env node

const axios = require("axios");

const BASE_URL = "http://localhost:3000";

async function testNewEndpoints() {
  console.log("================================================================================");
  console.log("TESTING NEW CHUTE SCAN TRACKING ENDPOINTS");
  console.log("================================================================================\n");

  try {
    // Test 1: Get scan stats for all chutes
    console.log("📊 TEST 1: GET /api/chute/all/scan-stats");
    console.log("─".repeat(80));
    const statsResponse = await axios.get(`${BASE_URL}/api/chute/all/scan-stats`);
    console.log(JSON.stringify(statsResponse.data, null, 2));
    console.log();

    // Test 2: Get scan history for chute 0009
    console.log("📋 TEST 2: GET /api/chute/0009/scan-history");
    console.log("─".repeat(80));
    const historyResponse = await axios.get(`${BASE_URL}/api/chute/0009/scan-history`);
    console.log(JSON.stringify(historyResponse.data, null, 2));
    console.log();

    console.log("✅ All endpoints working!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Error:", error.message);
    if (error.response?.data) {
      console.error("Response:", error.response.data);
    }
    process.exit(1);
  }
}

testNewEndpoints();
