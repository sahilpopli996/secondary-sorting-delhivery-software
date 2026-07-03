console.log("DIAGNOSTIC APP STARTING");

try {
  console.log("Attempting to require ScannerService...");
  const ScannerService = require("./services/ScannerService");
  console.log("✅ ScannerService loaded successfully");
  
  console.log("Creating instance...");
  const service = new ScannerService();
  console.log("✅ ScannerService instance created");
  
  console.log("Instance details:", {
    isRunning: service.isRunning,
    connectionNumber: service.connectionNumber,
    scannedWbns: service.scannedWbns.length
  });
  
} catch (error) {
  console.error("❌ ERROR:", error.message);
  console.error("Stack:", error.stack);
}

console.log("DIAGNOSTIC APP COMPLETE");
