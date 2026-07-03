console.log("=== SCANNER INIT TEST ===");

try {
  console.log("1. Requiring ScannerService...");
  const ScannerService = require("./src/services/ScannerService");
  console.log("✅ ScannerService required");

  console.log("2. Requiring ScannerInputHandler...");
  const ScannerInputHandler = require("./src/services/ScannerInputHandler");
  console.log("✅ ScannerInputHandler required");

  console.log("3. Creating ScannerService instance...");
  const scannerService = new ScannerService();
  console.log("✅ ScannerService instance created");

  console.log("4. Creating ScannerInputHandler instance...");
  const scannerHandler = new ScannerInputHandler(scannerService);
  console.log("✅ ScannerInputHandler instance created");

  console.log("5. Calling scannerService.start()...");
  scannerService.start();
  console.log("✅ scannerService.start() called");

  console.log("\n=== ALL TESTS PASSED ===");
  process.exit(0);
} catch (error) {
  console.error("❌ ERROR:", error.message);
  console.error("Stack:", error.stack);
  process.exit(1);
}
