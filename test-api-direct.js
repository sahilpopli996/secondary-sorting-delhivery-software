#!/usr/bin/env node

const https = require("https");

const TEST_WBN = "1490836683483884";

console.log("================================================================================");
console.log("DIRECT DELHIVERY API TEST");
console.log("================================================================================\n");

async function testDelhiveryAPI() {
  return new Promise((resolve, reject) => {
    const startTime = process.hrtime.bigint();

    const url = `https://hq.delhivery.com/api/p/search?wbn=${TEST_WBN}`;
    console.log(`📡 Calling: ${url}\n`);

    https
      .get(url, { timeout: 30000 }, (res) => {
        let data = "";

        res.on("data", (chunk) => {
          data += chunk;
        });

        res.on("end", () => {
          const endTime = process.hrtime.bigint();
          const duration = Number(endTime - startTime) / 1_000_000;

          console.log(`✅ API Response Time: ${duration.toFixed(2)}ms`);
          console.log(`   Status Code: ${res.statusCode}`);

          try {
            const json = JSON.parse(data);
            console.log(`   Response Keys: ${Object.keys(json).join(", ")}`);
            if (json.result) {
              console.log(`   Found ${json.result.length} result(s)`);
            }
            console.log(`\n   First 200 chars: ${JSON.stringify(json).substring(0, 200)}...`);
          } catch (e) {
            console.log(`   Raw response: ${data.substring(0, 200)}...`);
          }

          resolve(duration);
        });
      })
      .on("error", (err) => {
        const endTime = process.hrtime.bigint();
        const duration = Number(endTime - startTime) / 1_000_000;
        console.log(`❌ Error: ${err.message} (after ${duration.toFixed(2)}ms)`);
        resolve(duration);
      });
  });
}

async function main() {
  console.log(`Testing WBN: ${TEST_WBN}\n`);

  const duration = await testDelhiveryAPI();

  console.log("\n" + "═".repeat(80));
  console.log(`Delhivery API Response Time: ${duration.toFixed(0)}ms`);
  console.log("═".repeat(80));

  process.exit(0);
}

main();
