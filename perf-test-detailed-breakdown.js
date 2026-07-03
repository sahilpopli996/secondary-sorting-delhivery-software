#!/usr/bin/env node

const axios = require("axios");
const db = require("./src/config/db");

const BASE_URL = "http://localhost:3000";
const TEST_WBN = "1490836683483884";

console.log("================================================================================");
console.log("DETAILED PERFORMANCE BREAKDOWN - COMPONENT-LEVEL TIMING");
console.log("================================================================================\n");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function measureDelhiveryAPI() {
  console.log("📡 TEST 1: DELHIVERY API CALL (Independent)");
  console.log("─".repeat(80));

  try {
    const startTime = process.hrtime.bigint();

    const response = await axios.get(
      `https://hq.delhivery.com/api/p/search?wbn=${TEST_WBN}`,
      { timeout: 10000 }
    );

    const endTime = process.hrtime.bigint();
    const duration = Number(endTime - startTime) / 1_000_000;

    console.log(`✅ API Response Time: ${duration.toFixed(2)}ms`);
    console.log(`   Status: ${response.status}`);
    console.log(`   Data Keys: ${Object.keys(response.data).join(", ")}`);
    console.log();

    return duration;
  } catch (error) {
    console.log(`❌ API Error: ${error.message}`);
    console.log();
    return null;
  }
}

async function measureDatabaseLookup() {
  console.log("🗄️  TEST 2: DATABASE LOOKUP (Local shipments table)");
  console.log("─".repeat(80));

  try {
    const startTime = process.hrtime.bigint();

    const result = await db.query(
      "SELECT wbn, chute_id, payload FROM shipments WHERE wbn = $1 LIMIT 1",
      [TEST_WBN]
    );

    const endTime = process.hrtime.bigint();
    const duration = Number(endTime - startTime) / 1_000_000;

    console.log(`✅ Database Query Time: ${duration.toFixed(2)}ms`);
    if (result.rows.length > 0) {
      console.log(`   Found: WBN=${result.rows[0].wbn}, Chute=${result.rows[0].chute_id}`);
      const payload = result.rows[0].payload;
      if (payload) {
        console.log(`   Payload.source: ${payload.source}`);
        console.log(`   Payload.fetched_at: ${payload.fetched_at}`);
      }
    } else {
      console.log(`   Result: NOT FOUND`);
    }
    console.log();

    return duration;
  } catch (error) {
    console.log(`❌ Database Error: ${error.message}`);
    console.log();
    return null;
  }
}

async function measureConfigCacheLookup() {
  console.log("⚡ TEST 3: CONFIG CACHE LOOKUP (Chute resolution)");
  console.log("─".repeat(80));

  try {
    const startTime = process.hrtime.bigint();

    // Simulate config cache lookup
    const response = await axios.post(`${BASE_URL}/api/shipments`, {
      wbn: TEST_WBN,
      measureConfigOnly: true, // Special flag to measure only config
    });

    const endTime = process.hrtime.bigint();
    const duration = Number(endTime - startTime) / 1_000_000;

    console.log(`✅ Config Cache Lookup: ${duration.toFixed(2)}ms`);
    if (response.data.breakdown) {
      console.log(`   Breakdown: ${JSON.stringify(response.data.breakdown)}`);
    }
    console.log();

    return duration;
  } catch (error) {
    console.log(`⚠️  Config lookup not available: ${error.message}`);
    console.log();
    return null;
  }
}

async function measureFullScanRequest() {
  console.log("📤 TEST 4: FULL SCAN REQUEST (End-to-End)");
  console.log("─".repeat(80));

  try {
    const startTime = process.hrtime.bigint();

    const response = await axios.post(`${BASE_URL}/api/shipments`, {
      wbn: TEST_WBN,
    });

    const endTime = process.hrtime.bigint();
    const duration = Number(endTime - startTime) / 1_000_000;

    console.log(`✅ Full Request Time: ${duration.toFixed(2)}ms`);
    console.log(`   Chute ID: ${response.data.chute_id}`);
    console.log(`   Status: ${response.data.status}`);
    if (response.data.breakdown) {
      console.log(`   Server Breakdown: ${JSON.stringify(response.data.breakdown)}`);
    }
    console.log();

    return duration;
  } catch (error) {
    console.log(`❌ Request Error: ${error.message}`);
    console.log();
    return null;
  }
}

async function measureDatabaseUpdate() {
  console.log("💾 TEST 5: DATABASE UPDATE (Upsert)");
  console.log("─".repeat(80));

  try {
    const testPayload = {
      source: "global",
      scan: { wbn: TEST_WBN },
      delhivery: { wbn: TEST_WBN, st: "UD" },
      fetched_at: new Date().toISOString(),
    };

    const startTime = process.hrtime.bigint();

    const result = await db.query(
      `INSERT INTO shipments (wbn, oid, cn, pin, cl, mot, st, rcn, chute_id, payload, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::text, $10::jsonb, NOW())
       ON CONFLICT (wbn) DO UPDATE SET
       payload = EXCLUDED.payload,
       updated_at = NOW()
       RETURNING *;`,
      [
        TEST_WBN,
        `ORD-${TEST_WBN}`,
        "General Hub",
        "000000",
        "Amazon",
        "E",
        "UD",
        "General Hub",
        "0009",
        testPayload,
      ]
    );

    const endTime = process.hrtime.bigint();
    const duration = Number(endTime - startTime) / 1_000_000;

    console.log(`✅ Database Update Time: ${duration.toFixed(2)}ms`);
    console.log(`   Operation: INSERT/UPDATE completed`);
    console.log();

    return duration;
  } catch (error) {
    console.log(`❌ Database Update Error: ${error.message}`);
    console.log();
    return null;
  }
}

async function main() {
  try {
    console.log(`Testing WBN: ${TEST_WBN}\n`);

    const timings = {};

    // Run all tests
    timings.api = await measureDelhiveryAPI();
    await sleep(100);

    timings.dbLookup = await measureDatabaseLookup();
    await sleep(100);

    timings.configCache = await measureConfigCacheLookup();
    await sleep(100);

    timings.fullRequest = await measureFullScanRequest();
    await sleep(100);

    timings.dbUpdate = await measureDatabaseUpdate();

    // Summary
    console.log("================================================================================");
    console.log("📊 SUMMARY - WHERE TIME IS SPENT");
    console.log("================================================================================\n");

    const validTimings = Object.entries(timings).filter(([k, v]) => v !== null);

    if (validTimings.length > 0) {
      console.log("Component Timings:");
      validTimings.forEach(([component, time]) => {
        const pct = timings.fullRequest
          ? ((time / timings.fullRequest) * 100).toFixed(1)
          : "N/A";
        console.log(`  ${component.padEnd(20)}: ${time.toFixed(2).padStart(7)}ms (${pct}%)`);
      });

      console.log("\n" + "═".repeat(80));
      if (timings.fullRequest) {
        console.log(`\n🎯 FULL REQUEST TOTAL: ${timings.fullRequest.toFixed(2)}ms`);

        const breakdown = {
          "API Call": timings.api,
          "DB Lookup": timings.dbLookup,
          "Config Cache": timings.configCache,
          "DB Update": timings.dbUpdate,
          "Overhead": timings.fullRequest - (timings.api + timings.dbLookup + timings.configCache + timings.dbUpdate),
        };

        console.log("\n📉 Breakdown:");
        Object.entries(breakdown).forEach(([label, time]) => {
          if (time && time > 0) {
            const pct = ((time / timings.fullRequest) * 100).toFixed(1);
            console.log(`   ${label.padEnd(20)}: ${time.toFixed(2).padStart(7)}ms (${pct}%)`);
          }
        });
      }
    }

    console.log("\n" + "═".repeat(80));
    console.log("✅ Test Complete\n");

    process.exit(0);
  } catch (error) {
    console.error("❌ Test Failed:", error);
    process.exit(1);
  }
}

main();
