const axios = require("axios");
require("dotenv").config();

const WBN = "47073310689992";
const TOKEN = process.env.DELHIVERY_TOKEN || "";
const API_URL = process.env.DELHIVERY_API_URL || "https://hq.delhivery.com/api/p/search";

console.log("=".repeat(80));
console.log("DELHIVERY API TEST - WBN: " + WBN);
console.log("=".repeat(80));
console.log("");

async function testApiCall(description, params, headers) {
  console.log("TEST: " + description);
  console.log("URL: " + API_URL);
  console.log("Params: " + JSON.stringify(params));
  console.log("");

  try {
    const config = {
      params: params,
      headers: headers,
      timeout: 15000,
    };

    console.log("Request config:", JSON.stringify(config, null, 2));
    console.log("");

    const response = await axios.get(API_URL, config);

    console.log("✅ Response Status: " + response.status);
    console.log("✅ Response Data:");
    console.log(JSON.stringify(response.data, null, 2));
    console.log("");

    if (
      response.data &&
      response.data.status === 1 &&
      Array.isArray(response.data.result) &&
      response.data.result.length > 0
    ) {
      console.log("✅ SUCCESS - Got " + response.data.result.length + " result(s)");
      console.log("First result:");
      console.log(JSON.stringify(response.data.result[0], null, 2));
    } else {
      console.log("❌ NO RESULTS - Response format unexpected");
      console.log("   status: " + response.data?.status);
      console.log("   result length: " + (response.data?.result?.length || 0));
    }

    console.log("");
    console.log("=".repeat(80));
    console.log("");

    return response.data;
  } catch (error) {
    console.error("❌ Error: " + error.message);
    if (error.response) {
      console.error("Status: " + error.response.status);
      console.error("Data:", JSON.stringify(error.response.data, null, 2));
    }
    console.log("");
    console.log("=".repeat(80));
    console.log("");
    return null;
  }
}

async function runTests() {
  let authHeader = TOKEN;
  if (TOKEN && !TOKEN.startsWith("Bearer ")) {
    authHeader = `Bearer ${TOKEN}`;
  }

  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  if (authHeader && authHeader.trim() !== "") {
    headers.Authorization = authHeader;
  }

  // Test 1: Current implementation (singular wbn)
  console.log("\n");
  console.log("TEST 1: Current implementation (singular 'wbn' parameter)");
  console.log("-".repeat(80));
  await testApiCall("Singular wbn parameter", { wbn: WBN }, headers);

  // Test 2: Plural wbns parameter
  console.log("\nTEST 2: Plural 'wbns' parameter (like Postman example)");
  console.log("-".repeat(80));
  await testApiCall("Plural wbns parameter", { wbns: WBN }, headers);

  // Test 3: With expected parameter (from Postman example)
  console.log("\nTEST 3: With 'expected' parameter");
  console.log("-".repeat(80));
  await testApiCall("With expected parameter", { wbn: WBN, expected: "Faridabad_MathuraRoad_GW (Haryana)" }, headers);

  // Test 4: Multiple WBNs with wbns parameter
  console.log("\nTEST 4: Multiple WBNs with plural 'wbns' parameter");
  console.log("-".repeat(80));
  await testApiCall("Multiple wbns", { wbns: WBN + "," + WBN }, headers);

  console.log("\n✅ TEST COMPLETE");
  process.exit(0);
}

runTests().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
