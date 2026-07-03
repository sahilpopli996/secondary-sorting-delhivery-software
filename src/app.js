console.log("\n\n🔴🔴🔴 APP.JS IS EXECUTING - FRESH VERSION 🔴🔴🔴\n");

const { spawnSync } = require('child_process');

function stopExistingNodeProcesses() {
  if (process.platform !== 'win32') {
    return;
  }

  const command = [
    `$nodeProcessId = ${process.pid}`,
    '$nodeProcesses = Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object { $_.Id -ne $nodeProcessId }',
    'if ($nodeProcesses) { $nodeProcesses | ForEach-Object { Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue } }'
  ].join(';');

  console.log('Stopping existing Node processes before backend startup...');
  const result = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', command], {
    stdio: 'inherit'
  });

  if (result.error) {
    console.error('Failed to stop existing Node processes:', result.error.message);
  }
}

stopExistingNodeProcesses();

require('dotenv').config();
const express = require('express');
const cors = require('cors');

console.log("🔴 Modules loaded, now requiring services...");

require('./config/db');
const { activatePtlChute } = require('./services/ptlController');
const ScannerService = require('./services/ScannerService');
const ScannerInputHandler = require('./services/ScannerInputHandler');

console.log("🔴 All services imported successfully");

const app = express();

app.use(cors());
app.use(express.json());

// Test endpoint to verify routing
app.post("/api/test", (req, res) => {
  console.log("[TEST] Test endpoint hit");
  res.json({ success: true, message: "Test endpoint working" });
});

const shipmentRoutes = require('./routes/shipmentRoutes');
const scannerRoutes = require('./routes/scannerRoutes');

app.use("/api", shipmentRoutes);
app.use("/api", scannerRoutes);

app.get("/health", (req, res) => {
  res.json({ success: true, message: "Sorter Backend Running" });
});

// 404 catch-all handler
app.use((req, res) => {
  console.log(`[404] Unmatched request: ${req.method} ${req.originalUrl}`);
  res.status(404).json({
    success: false,
    error: "Route not found",
    path: req.originalUrl,
    method: req.method
  });
});

const PORT = process.env.PORT || 3000;

// ============ SCANNER SERVICE INITIALIZATION ============
console.log("\n========== SCANNER SERVICE INITIALIZATION ==========");
console.log("SCANNER_ENABLED env var:", process.env.SCANNER_ENABLED);

let scannerService = null;
let scannerHandler = null;

try {
  if (process.env.SCANNER_ENABLED !== "false") {
    console.log("✅ Creating ScannerService instance...");
    scannerService = new ScannerService();
    console.log("✅ ScannerService instance created");

    console.log("✅ Creating ScannerInputHandler instance...");
    scannerHandler = new ScannerInputHandler(scannerService);
    console.log("✅ ScannerInputHandler instance created");

    // Expose to routes via app.locals
    app.locals.scannerService = scannerService;
    app.locals.scannerHandler = scannerHandler;
    console.log("✅ Exposed to app.locals");

    console.log("✅ Calling scannerService.start()...");
    scannerService.start();
    console.log("✅ scannerService.start() called");
    
    console.log("========== SCANNER SERVICE READY ==========\n");
  } else {
    console.log("ℹ️  Scanner service disabled via SCANNER_ENABLED=false\n");
  }
} catch (error) {
  console.error("❌ CRITICAL ERROR during scanner initialization:");
  console.error("   Message:", error.message);
  console.error("   Stack:", error.stack);
  console.error("========== SCANNER SERVICE INITIALIZATION FAILED ==========\n");
}

app.listen(PORT, () => {
  console.log('Server running on port ' + PORT);
});
