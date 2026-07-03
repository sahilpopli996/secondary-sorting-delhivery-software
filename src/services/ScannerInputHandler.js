const db = require("../config/db");
const { deactivatePtlChute } = require("./ptlController");
const { handleScannedShipment, resolveDisplayValueForPtl } = require("./shipmentService");
const EventEmitter = require("events");

/**
 * ScannerInputHandler - Processes barcode scans from ScannerService
 *
 * Uses the EXACT SAME logic as frontend TestAWB.jsx:
 * 1. Calls handleScannedShipment (same as /api/shipments endpoint)
 * 2. Gets back full shipment data with chute_id
 * 3. Activates PTL with the resolved chute
 * 
 * This ensures scanner and frontend have identical processing logic
 */
class ScannerInputHandler extends EventEmitter {
  constructor(scannerService) {
    super();
    this.scanner = scannerService;
    this.currentActiveChuteId = null; // Track which chute is currently lit
    this.currentActiveScannerNode = null; // Track which scanner address activated the current PTL

    // Listen for barcode events from scanner
    this.scanner.on("barcode", (data) => this.onBarcodeScanned(data));
    this.scanner.on("error", (data) => this.onScannerError(data));

    console.log("[SCANNER-HANDLER] Initialized");
  }

  normalizeWbn(value) {
    const raw = String(value ?? "");
    return raw
      .replace(/[-]+/g, "")
      .replace(/[\s\u00A0]+/g, "")
      .trim()
      .toUpperCase();
  }

  /**
   * Handle barcode scanned event - Uses exact same logic as frontend
   */
  async onBarcodeScanned(data) {
    const { wbn, timestamp, scanNumber } = data;
    const normalizedWbn = this.normalizeWbn(wbn);

    console.log("");
    console.log("=====================================");
    console.log("[SCANNER-HANDLER] Raw WBN: " + JSON.stringify(wbn));
    console.log("[SCANNER-HANDLER] Normalized WBN: " + normalizedWbn);
    console.log("[SCANNER-HANDLER] Scan #: " + scanNumber);
    console.log("=====================================");

    try {
      // ✅ USE THE EXACT SAME FUNCTION AS FRONTEND
      // This ensures scanner and frontend have identical logic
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
        source: "scanner", // Track that this came from scanner
        sourceNode: data.sourceNode || null
      };

      const result = await handleScannedShipment(shipmentData);

      // Extract results from the same response structure as frontend
      const delhiveryPayload = result?.payload?.delhivery || result;
      const chuteId = result?.chute_id || delhiveryPayload?.chute_id || null;
      const lightColor = result?.light_color || "green";
      const scanCount = result?.scan_count;
      const displayValue = await resolveDisplayValueForPtl(result, chuteId);

      console.log("[SCANNER-HANDLER] ✅ Result from handleScannedShipment:");
      console.log("[SCANNER-HANDLER]    Shipment ID: " + result?.id);
      console.log("[SCANNER-HANDLER]    Chute: " + chuteId);
      console.log("[SCANNER-HANDLER]    Light Color: " + lightColor);
      console.log("[SCANNER-HANDLER]    Scan Count: " + scanCount);
      console.log("[SCANNER-HANDLER]    Status: " + delhiveryPayload?.st);

      // Validate we have a chute
      if (!chuteId || !/^\d{4}$/.test(String(chuteId).trim())) {
        console.error("[SCANNER-HANDLER] ❌ No valid chute resolved");
        return;
      }

      // 3a. If a different chute is currently active, deactivate it first
      const incomingScannerNode = data.sourceNode || null;
      const shouldDeactivatePrevious = this.currentActiveChuteId && (
        this.currentActiveChuteId !== chuteId ||
        this.currentActiveScannerNode !== incomingScannerNode
      );

      if (shouldDeactivatePrevious) {
        console.log("[SCANNER-HANDLER] 🔴 Deactivating previous chute: " + this.currentActiveChuteId + " from scanner node " + this.currentActiveScannerNode);
        try {
          await deactivatePtlChute(this.currentActiveChuteId, this.currentActiveScannerNode);
        } catch (error) {
          console.log("[SCANNER-HANDLER] ⚠️  Warning deactivating previous chute: " + error.message);
        }
      }

      // 4. Let the shipment-processing pipeline activate the PTL once.
      // This avoids the scanner path applying a second, inconsistent activation.
      console.log("[SCANNER-HANDLER] 💡 PTL activation is handled by the shipment pipeline");

      // 4a. Update currently active chute and scanner node
      this.currentActiveChuteId = chuteId;
      this.currentActiveScannerNode = incomingScannerNode;

      console.log("[SCANNER-HANDLER] ✅ Scan processing complete");

      // 5. Emit event for external listeners
      this.emit("scan_processed", {
        shipmentId: result?.id,
        wbn: normalizedWbn,
        chuteId: chuteId,
        lightColor: lightColor,
        displayValue: displayValue,
        scanCount: scanCount,
        status: delhiveryPayload?.st,
        timestamp: timestamp,
        ptlElapsedTime: 0,
        source: "scanner"
      });

    } catch (error) {
      console.error("[SCANNER-HANDLER] ❌ Error processing scan:", error.message);
      console.error(error);
    }
  }

  /**
   * Handle scanner errors
   */
  onScannerError(error) {
    console.error("[SCANNER-HANDLER] ❌ Scanner error:", error);
  }
}

module.exports = ScannerInputHandler;
