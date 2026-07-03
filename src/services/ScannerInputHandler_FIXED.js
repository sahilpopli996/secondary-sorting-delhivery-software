const db = require("../config/db");
const { activatePtlChute, deactivatePtlChute } = require("./ptlController");
const { resolveChuteIdFromConfig } = require("./shipmentService");
const EventEmitter = require("events");

/**
 * ScannerInputHandler - Processes barcode scans from ScannerService
 *
 * When a barcode is scanned:
 * 1. Looks up shipment by WBN in database
 * 2. Gets chute assignment for that shipment
 * 3. Calculates color based on shipment properties
 * 4. Calls activatePtlChute to light up the PTL hardware
 */
class ScannerInputHandler extends EventEmitter {
  constructor(scannerService) {
    super();
    this.scanner = scannerService;
    this.currentActiveChuteId = null; // Track which chute is currently lit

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
   * Handle barcode scanned event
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
      // 1. Look up shipment by WBN
      const shipment = await this.findShipmentByWbn(normalizedWbn);

      // Handle shipment not found
      if (!shipment) {
        console.error("[SCANNER-HANDLER] ❌ Shipment not found for WBN: " + normalizedWbn);
        return;
      }

      console.log("[SCANNER-HANDLER] ✅ Shipment found");
      console.log("[SCANNER-HANDLER]    ID: " + shipment.id);
      console.log("[SCANNER-HANDLER]    DB WBN: " + JSON.stringify(shipment.wbn));
      console.log("[SCANNER-HANDLER]    DB Chute: " + shipment.chute_id);

      // 2. Get chute assignment
      let chuteId = shipment.chute_id;

      // If chute is null, resolve it from rules based on shipment properties
      if (!chuteId) {
        console.log("[SCANNER-HANDLER] ⚠️  Chute is null, resolving from config rules...");
        chuteId = await resolveChuteIdFromConfig(shipment);
        
        if (chuteId) {
          console.log("[SCANNER-HANDLER] ✅ Resolved chute from rules: " + chuteId);
        } else {
          console.error("[SCANNER-HANDLER] ❌ Could not resolve chute from rules");
          return;
        }
      }

      // 3. Calculate display value and color
      const displayValue = this.calculateDisplayValue(shipment);
      const lightColor = this.calculateLightColor(shipment);

      console.log("[SCANNER-HANDLER] 📍 Chute: " + chuteId);
      console.log("[SCANNER-HANDLER] 🎨 Color: " + lightColor);
      console.log("[SCANNER-HANDLER] 📊 Display: " + displayValue);

      // 3a. If a different chute is currently active, deactivate it first
      if (this.currentActiveChuteId && this.currentActiveChuteId !== chuteId) {
        console.log("[SCANNER-HANDLER] 🔴 Deactivating previous chute: " + this.currentActiveChuteId);
        
        try {
          await deactivatePtlChute(this.currentActiveChuteId);
        } catch (error) {
          console.log("[SCANNER-HANDLER] ⚠️  Warning deactivating previous chute: " + error.message);
        }
      }

      // 4. Activate PTL hardware
      console.log("[SCANNER-HANDLER] 💡 Activating PTL...");

      const ptlResult = await activatePtlChute(
        chuteId,
        displayValue,
        lightColor
      );

      // 4a. Update currently active chute
      this.currentActiveChuteId = chuteId;

      console.log("[SCANNER-HANDLER] ✅ PTL Activated");
      console.log("[SCANNER-HANDLER]    Node: " + ptlResult.nodeNumber);
      console.log("[SCANNER-HANDLER]    Elapsed: " + ptlResult.elapsedTime + "ms");

      // 5. Update shipment with scan info (optional)
      await this.updateShipmentWithScan(shipment.id, normalizedWbn);

      console.log("[SCANNER-HANDLER] ✅ Scan processing complete");

      this.emit("scan_processed", {
        shipmentId: shipment.id,
        wbn: normalizedWbn,
        chuteId: chuteId,
        lightColor: lightColor,
        displayValue: displayValue,
        timestamp: timestamp,
        ptlElapsedTime: ptlResult.elapsedTime
      });

    } catch (error) {
      console.error("[SCANNER-HANDLER] ❌ Error processing scan:", error.message);
      console.error(error);
    }
  }

  /**
   * Find shipment by WBN
   */
  async findShipmentByWbn(wbn) {
    const normalizedWbn = this.normalizeWbn(wbn);

    try {
      const result = await db.query(
        `SELECT id, wbn, chute_id, bag_id, cn, mot, cl, st, rcn 
           FROM shipments 
           WHERE wbn = $1 
           LIMIT 1`,
        [normalizedWbn]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return result.rows[0];
    } catch (error) {
      console.error("[SCANNER-HANDLER] ❌ Error finding shipment:", error.message);
      return null;
    }
  }

  /**
   * Calculate display value based on shipment
   */
  calculateDisplayValue(shipment) {
    if (!shipment) return "NA";
    
    // Show shipment ID or WBN last 4 digits
    const wbnDisplay = shipment.wbn ? shipment.wbn.slice(-4) : "NA";
    return wbnDisplay;
  }

  /**
   * Calculate light color based on shipment properties
   */
  calculateLightColor(shipment) {
    if (!shipment) return "white";

    // Default color logic - can be enhanced based on business rules
    const mode = (shipment.mot || "").toUpperCase();
    
    if (mode === "S") return "green";    // Surface - green
    if (mode === "E") return "yellow";   // Express - yellow
    if (mode === "A") return "red";      // Air - red
    
    return "white"; // Default
  }

  /**
   * Update shipment with scan info
   */
  async updateShipmentWithScan(shipmentId, wbn) {
    try {
      await db.query(
        `UPDATE shipments 
           SET last_scanned_at = NOW(), scanned_wbn = $1 
           WHERE id = $2`,
        [wbn, shipmentId]
      );
    } catch (error) {
      console.log("[SCANNER-HANDLER] ⚠️  Could not update shipment scan info:", error.message);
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
