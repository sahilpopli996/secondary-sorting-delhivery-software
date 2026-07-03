const express = require("express");
const router = express.Router();

/**
 * Scanner Diagnostic Endpoint
 * Allows testing scanner integration without hardware
 */

/**
 * GET /api/scanner/status
 * Returns current scanner service status
 */
router.get("/scanner/status", (req, res) => {
  try {
    const scannerService = req.app.locals.scannerService;
    if (!scannerService) {
      return res.status(503).json({
        success: false,
        scanner: {
          initialized: false,
          running: false,
          connected: false
        }
      });
    }
    const socket = scannerService.currentSocket;
    res.json({
      success: true,
      scanner: {
        initialized: true,
        running: scannerService.isRunning,
        connected: Boolean(socket && !socket.destroyed),
        scansReceived: scannerService.getScannedWbns().length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/scanner/test-wbn
 * Simulate a barcode scan (for testing without hardware)
 * Uses the EXACT SAME logic as the scanner hardware path
 *
 * Body: { wbn: "12345678" }
 */
router.post("/scanner/test-wbn", async (req, res) => {
  try {
    const { wbn } = req.body;

    if (!wbn) {
      return res.status(400).json({
        success: false,
        error: "Missing wbn in request body"
      });
    }

    // ✅ USE THE EXACT SAME FUNCTION AS SCANNER SERVICE
    // This ensures test endpoint and scanner have identical logic
    const { handleScannedShipment, resolveDisplayValueForPtl } = require("../services/shipmentService");
    const { activatePtlChute } = require("../services/ptlController");

    console.log("[TEST] Simulating barcode scan for WBN: " + wbn);

    // Normalize WBN (same as scanner does)
    const normalizedWbn = String(wbn)
      .replace(/[-]+/g, "")
      .replace(/[\s\u00A0]+/g, "")
      .trim()
      .toUpperCase();

    const shipmentData = {
      wbn: normalizedWbn,
      oid: `ORD-${normalizedWbn}`,
      cn: null,
      pin: "000000",
      cl: "Scanner",
      mot: "E",
      st: "UD",
      rcn: null,
      chute_id: null,
      source: "scanner_test" // Track that this came from test endpoint
    };

    const result = await handleScannedShipment(shipmentData);

    // Extract results from the same response structure
    const delhiveryPayload = result?.payload?.delhivery || result;
    const chuteId = result?.chute_id || delhiveryPayload?.chute_id || null;
    const lightColor = result?.light_color || "green";
    const displayValue = await resolveDisplayValueForPtl(result, chuteId);

    console.log("[TEST] ✅ Result from handleScannedShipment:");
    console.log("[TEST]    Shipment ID: " + result?.id);
    console.log("[TEST]    Chute: " + chuteId);
    console.log("[TEST]    Light Color: " + lightColor);
    console.log("[TEST]    Scan Count: " + (result?.scan_count || result?.count || "N/A"));

    if (!chuteId || !/^\d{4}$/.test(String(chuteId).trim())) {
      return res.status(400).json({
        success: false,
        error: "Could not resolve valid chute",
        shipmentId: result?.id,
        wbn: normalizedWbn
      });
    }

    // Activate PTL
    console.log("[TEST] 💡 Activating PTL...");
    const ptlResult = await activatePtlChute(
      chuteId,
      displayValue,
      lightColor
    );

    console.log("[TEST] ✅ PTL activated");

    res.json({
      success: true,
      message: "Test barcode processed successfully (using handleScannedShipment)",
      wbn: normalizedWbn,
      shipmentId: result?.id,
      chuteId: chuteId,
      lightColor: lightColor,
      scanCount: result?.scan_count || result?.count || 1,
      status: delhiveryPayload?.st,
      ptlResult: {
        nodeNumber: ptlResult.nodeNumber,
        elapsedTime: ptlResult.elapsedTime,
        message: ptlResult.message
      }
    });

  } catch (error) {
    console.error("[TEST] Error: " + error.message);

    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/scanner/scanned-wbns
 * Returns list of all scanned WBNs in current session
 */
router.get("/scanner/scanned-wbns", (req, res) => {
  try {
    const scannerService = req.app.locals.scannerService;
    if (!scannerService) {
      return res.status(503).json({
        success: false,
        error: "Scanner service is not initialized"
      });
    }
    res.json({
      success: true,
      scannedWbns: scannerService.getScannedWbns()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/scanner/test-color-logic
 * Direct test of color logic without shipment configuration
 * Body: { wbn: "test123", chuteId: "0001" }
 */
router.post("/scanner/test-color-logic", async (req, res) => {
  try {
    const { wbn, chuteId } = req.body;

    if (!wbn || !chuteId) {
      return res.status(400).json({
        success: false,
        error: "Missing wbn or chuteId"
      });
    }

    const { trackChuteScans } = require("../services/shipmentService");

    console.log(`[COLOR-TEST] Testing color logic for WBN=${wbn}, chuteId=${chuteId}`);

    const scannerNode = Number.isInteger(Number(req.body.scannerNode)) ? Number(req.body.scannerNode) : null;
    const result = await trackChuteScans(wbn, chuteId, scannerNode);

    console.log(`[COLOR-TEST] Result: ${JSON.stringify(result)}`);

    res.json({
      success: true,
      wbn,
      chuteId,
      lightColor: result.lightColor,
      isFirstScan: result.isFirstScan,
      count: result.count,
      message: `Color: ${result.lightColor}`
    });
  } catch (error) {
    console.error("[COLOR-TEST] Error: " + error.message);
    res.status(500).json({
      success: false,
      error: error.message,
      stack: error.stack
    });
  }
});

module.exports = router;
