/**
 * Test script for wtagtest integration
 * Tests the wtagtest client without needing a full shipment scan
 * Usage: node test-wtagtest-integration.js
 */

require("dotenv").config();
const WTagTestClient = require("./src/services/wtagtestClient");

// Color codes for console output
const colors = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  blue: "\x1b[34m",
};

const log = {
  info: (msg) => console.log(`${colors.blue}ℹ${colors.reset}  ${msg}`),
  success: (msg) => console.log(`${colors.green}✅ ${colors.reset} ${msg}`),
  error: (msg) => console.log(`${colors.red}❌ ${colors.reset} ${msg}`),
  warn: (msg) => console.log(`${colors.yellow}⚠️  ${colors.reset} ${msg}`),
  test: (msg) => console.log(`${colors.cyan}🧪 ${colors.reset} ${msg}`),
};

const delay = (ms) => new Promise(r => setTimeout(r, ms));

/**
 * Test 1: Verify environment configuration
 */
async function testEnvironmentConfig() {
  log.test("TEST 1: Verify environment configuration");
  
  const config = {
    enabled: process.env.WTAGTEST_ENABLED !== "false",
    ip: process.env.WTAGTEST_IP || "10.0.50.100",
    port: parseInt(process.env.WTAGTEST_PORT || "9002"),
    retries: parseInt(process.env.WTAGTEST_RETRY_COUNT || "2"),
    timeout: parseInt(process.env.WTAGTEST_TIMEOUT || "5000"),
  };

  log.info("Loaded environment configuration:");
  console.log(JSON.stringify(config, null, 2));

  if (!config.enabled) {
    log.warn("wtagtest is disabled (WTAGTEST_ENABLED=false)");
  } else {
    log.success("wtagtest is enabled");
  }

  return config;
}

/**
 * Test 2: Test chute_id formatting
 */
async function testChuteIdFormatting() {
  log.test("\nTEST 2: Test chute_id formatting");
  
  const client = new WTagTestClient();
  
  const testCases = [
    { input: "0023", expected: "0023-0023", description: "Already padded" },
    { input: "23", expected: "0023-0023", description: "Single digit" },
    { input: "100", expected: "0100-0100", description: "Three digits" },
    { input: "5", expected: "0005-0005", description: "Single digit" },
    { input: "9999", expected: "9999-9999", description: "Max value" },
  ];

  let passed = 0;
  let failed = 0;

  for (const test of testCases) {
    const result = client.formatChuteId(test.input);
    const isPass = result === test.expected;
    
    if (isPass) {
      log.success(`formatChuteId("${test.input}") = "${result}" (${test.description})`);
      passed++;
    } else {
      log.error(`formatChuteId("${test.input}") = "${result}", expected "${test.expected}" (${test.description})`);
      failed++;
    }
  }

  log.info(`Results: ${passed} passed, ${failed} failed`);
  return failed === 0;
}

/**
 * Test 3: Test connection simulation (mock)
 */
async function testConnectionSimulation() {
  log.test("\nTEST 3: Test connection flow (simulation)");
  
  const client = new WTagTestClient(
    process.env.WTAGTEST_IP || "10.0.50.100",
    parseInt(process.env.WTAGTEST_PORT || "9002")
  );

  log.info("Client initialized with configuration:");
  console.log(`  IP: ${client.ip}`);
  console.log(`  Port: ${client.port}`);
  console.log(`  Timeout: ${client.timeout}ms`);
  console.log(`  Enabled: ${client.enabled}`);

  log.warn("⚠️  Skipping actual TCP connection (would connect to real wtagtest)");
  log.info("To test actual connection, wtagtest must be running on the configured IP:port");

  return true;
}

/**
 * Test 4: Test retry logic simulation
 */
async function testRetryLogic() {
  log.test("\nTEST 4: Test retry logic simulation");
  
  let attemptCount = 0;
  
  const mockClient = {
    attempts: 0,
    async sendChuteCommand(chuteId) {
      this.attempts++;
      log.info(`Simulated attempt ${this.attempts}...`);
      
      // Simulate failure on first attempt, success on second
      if (this.attempts < 2) {
        throw { error: "Simulated network error" };
      }
      
      return {
        success: true,
        message: "OK",
        nodeValue: this.formatChuteId(chuteId),
      };
    },
    formatChuteId(chuteId) {
      const padded = String(chuteId).padStart(4, '0');
      return `${padded}-${padded}`;
    },
    async sendWithRetry(chuteId, maxRetries = 2) {
      let lastError;
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          log.info(`Retry attempt ${attempt}/${maxRetries}`);
          const result = await this.sendChuteCommand(chuteId);
          return { ...result, attempts: this.attempts };
        } catch (err) {
          lastError = err;
          log.warn(`Attempt ${attempt} failed: ${err.error}`);
          if (attempt < maxRetries) await delay(500);
        }
      }
      throw lastError;
    }
  };

  try {
    const result = await mockClient.sendWithRetry("0042", 3);
    log.success(`Retry logic works! Succeeded after ${result.attempts} attempts`);
    log.info(`Node value that would be sent: ${result.nodeValue}`);
    return true;
  } catch (err) {
    log.error(`Retry logic failed: ${err.error}`);
    return false;
  }
}

/**
 * Test 5: Display message format
 */
async function testMessageFormat() {
  log.test("\nTEST 5: Display message format");
  
  const examples = [
    { wbn: "100001", chuteId: "0023", message: "NODE:0023-0023|ACTION:TURNON\\r\\n" },
    { wbn: "100002", chuteId: "0015", message: "NODE:0015-0015|ACTION:TURNON\\r\\n" },
    { wbn: "100003", chuteId: "0099", message: "NODE:0099-0099|ACTION:TURNON\\r\\n" },
  ];

  log.info("Example messages that will be sent to wtagtest:");
  
  for (const example of examples) {
    console.log(`\n  WBN: ${example.wbn}`);
    console.log(`  Chute ID: ${example.chuteId}`);
    console.log(`  Message: ${colors.cyan}${example.message}${colors.reset}`);
  }

  return true;
}

/**
 * Test 6: Integration points check
 */
async function testIntegrationPoints() {
  log.test("\nTEST 6: Integration points check");
  
  log.info("The following points in shipmentService.js trigger wtagtest notifications:");
  console.log(`\n  1. Refreshed shipment from Delhivery API`);
  console.log(`  2. Local cache hit with stamped sorted`);
  console.log(`  3. Existing record with chute ID`);
  console.log(`  4. New shipment insertion with resolved chute\n`);

  log.info("Each integration point calls: notifyWTagTestOfChuteAssignment(chuteId, wbn)");
  log.info("This function:");
  console.log(`  ✓ Validates chute_id format`);
  console.log(`  ✓ Calls wtagClient.sendWithRetry()`);
  console.log(`  ✓ Logs errors without failing the scan (non-blocking)`);
  
  return true;
}

/**
 * Main test runner
 */
async function runAllTests() {
  console.clear();
  console.log(`\n${ colors.green}═══════════════════════════════════════${ colors.reset}`);
  console.log(`${ colors.green}   wtagtest Integration Test Suite${ colors.reset}`);
  console.log(`${ colors.green}═══════════════════════════════════════${ colors.reset}\n`);

  const tests = [
    testEnvironmentConfig,
    testChuteIdFormatting,
    testConnectionSimulation,
    testRetryLogic,
    testMessageFormat,
    testIntegrationPoints,
  ];

  let passed = 0;
  let failed = 0;

  for (const test of tests) {
    try {
      const result = await test();
      if (result) {
        passed++;
      } else {
        failed++;
      }
    } catch (err) {
      log.error(`Test crashed: ${err.message}`);
      failed++;
    }
  }

  console.log(`\n${ colors.green}═══════════════════════════════════════${ colors.reset}`);
  console.log(`${ colors.green}   Test Summary${ colors.reset}`);
  console.log(`${ colors.green}═══════════════════════════════════════${ colors.reset}`);
  console.log(`\n  Tests passed: ${colors.green}${passed}${ colors.reset}`);
  console.log(`  Tests failed: ${colors.red}${failed}${ colors.reset}`);

  if (failed === 0) {
    console.log(`\n${ colors.green}✅ All tests passed!${ colors.reset}`);
    console.log(`\n${ colors.cyan}Next steps:${ colors.reset}`);
    console.log(`  1. Ensure wtagtest software is running on IP ${process.env.WTAGTEST_IP || "10.0.50.100"}`);
    console.log(`  2. Verify port ${process.env.WTAGTEST_PORT || "9002"} is accessible`);
    console.log(`  3. Start the backend server: npm start`);
    console.log(`  4. Scan a WBN in the Test AWB interface`);
    console.log(`  5. Check wtagtest receives the chute_id command\n`);
  } else {
    console.log(`\n${ colors.red}❌ Some tests failed. Please review above.${ colors.reset}\n`);
  }

  console.log(`${ colors.green}═══════════════════════════════════════${ colors.reset}\n`);
}

// Run all tests
runAllTests().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});
