const { handleScannedShipment } = require("../services/shipmentService");
const fs = require("fs");

const LOG_FILE = "./debug-scan-count.log";
const log = (msg) => fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${msg}\n`);

const processScan = async (req, res) => {
  try {
    const incomingShipment = req.body || {};

    // Check if coming from automated barcode array scanner layout
    if (Array.isArray(incomingShipment.barcodes) && incomingShipment.barcodes.length > 0) {
      const rawBarcode = incomingShipment.barcodes[0];
      const shipment = {
        wbn: rawBarcode,
        oid: `ORD-${rawBarcode}`,
        cn: null,
        pin: "000000",
        cl: "Amazon",
        mot: "E",
        st: "UD",
        rcn: null,
        chute_id: null,
      };

      const result = await handleScannedShipment(shipment);
      const delhiveryPayload = result?.payload?.delhivery || result;
      const chuteId = result?.chute_id || delhiveryPayload?.chute_id || null;
      const isResolved = Boolean(chuteId && /^\d{4}$/.test(String(chuteId).trim()));
      const resolvedStatus = delhiveryPayload?.st || result?.st || (isResolved ? "SORTED" : "UNSORTED");
      const resolvedReason = delhiveryPayload?.reason || result?.reason || (isResolved ? "UL" : "IBO");

      log(`WBN=${result?.wbn}, result.scan_count=${result?.scan_count}, payload.delhivery.scan_count=${result?.payload?.delhivery?.scan_count}`);

      return res.status(200).json({
        success: isResolved,
        status: resolvedStatus,
        reason: resolvedReason,
        ...delhiveryPayload,
        chute_id: chuteId,
        light_color: result?.light_color,
        scan_count: result?.scan_count,
        is_first_scan: result?.is_first_scan,
        is_bca_event: result?.is_bca_event || false,
        bca_temporary_display: result?.bca_temporary_display || false,
        bca_revert_after_ms: result?.bca_revert_after_ms || null,
        display_value: result?.display_value || null,
        display_value_revert: result?.display_value_revert || null,
      });
    }

    const result = await handleScannedShipment(incomingShipment);
    const delhiveryPayload = result?.payload?.delhivery || result;
    const chuteId = result?.chute_id || delhiveryPayload?.chute_id || null;
    const isResolved = Boolean(chuteId && /^\d{4}$/.test(String(chuteId).trim()));
    const resolvedStatus = delhiveryPayload?.st || result?.st || (isResolved ? "SORTED" : "UNSORTED");
    const resolvedReason = delhiveryPayload?.reason || result?.reason || (isResolved ? "UL" : "IBO");

    log(`FINAL RESPONSE: scan_count=${result?.scan_count}, delhivery.scan_count=${delhiveryPayload?.scan_count}, light_color=${result?.light_color}`);
    
    return res.status(200).json({
      success: isResolved,
      status: resolvedStatus,
      reason: resolvedReason,
      ...delhiveryPayload,
      chute_id: chuteId,
      light_color: result?.light_color,
      scan_count: result?.scan_count,
      is_first_scan: result?.is_first_scan,
      is_bca_event: result?.is_bca_event || false,
      bca_temporary_display: result?.bca_temporary_display || false,
      bca_revert_after_ms: result?.bca_revert_after_ms || null,
      display_value: result?.display_value || null,
      display_value_revert: result?.display_value_revert || null,
    });

  } catch (error) {
    console.error("❌ Shipment processing failed:", error.message || error);
    console.error("   Full error:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = { processScan };