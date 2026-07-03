// src/routes/shipmentRoutes.js
const express = require("express");
const router = express.Router();
console.log("🔥 ShipmentRoutes loaded - Router created");
const multer = require("multer");

// Configure multer middleware to direct temporary CSV files into the uploads directory
const upload = multer({ dest: "uploads/" });

// Core Sorter System Controller Modules
const shipmentController = require("../controllers/shipmentController");
const bagController = require("../controllers/bagController");
const chuteController = require("../controllers/chuteController"); // Handles CSV configs
const ptlController = require("../controllers/ptlController"); // Handles PTL CSV configs
const authController = require("../controllers/authController");

const DELHIVERY_WBN_REGEX = /^S?[0-9]{11,16}$|^[A-Z]{2}\d{9}[A-Z]{2}$|^1[0-9]{27}$|^\d{20}00\d{12}$|^[A-Z]{2}\d{10}$/;

const sanitizeShipmentForUi = (record) => {
  if (!record || typeof record !== "object") return record;

  const payload = record.payload && typeof record.payload === "object" ? record.payload : {};
  const delhivery = payload.delhivery && typeof payload.delhivery === "object" ? payload.delhivery : null;
  const wbn = String(record.wbn || delhivery?.wbn || "").trim();
  const isValidWbn = DELHIVERY_WBN_REGEX.test(wbn);

  if (!delhivery) return record;

  const enrichedDelhivery = {
    ...delhivery,
    chute_id: record.chute_id || delhivery.chute_id || null,
    wbn: record.wbn || delhivery.wbn || null,
    oid: record.oid || delhivery.oid || null,
    cl: record.cl || delhivery.cl || null,
    mot: record.mot || delhivery.mot || null,
    st: record.st || delhivery.st || null,
    rcn: record.rcn || delhivery.rcn || null,
    reason: record.reason || delhivery.reason || null,
  };

  const normalizedReason = !isValidWbn
    ? "IBO"
    : (record.reason || payload.delhivery?.reason || delhivery?.reason || null);
  const normalizedStatus = !isValidWbn
    ? "UNSORTED"
    : (record.st || payload.delhivery?.st || delhivery?.st || null);

  return {
    ...record,
    ...enrichedDelhivery,
    payload: {
      ...payload,
      delhivery: {
        ...enrichedDelhivery,
        reason: normalizedReason,
        st: normalizedStatus,
      },
    },
    source: payload.source || record.source || "global",
    fetched_at: payload.fetched_at || record.fetched_at || null,
    reason: normalizedReason,
    st: normalizedStatus,
    chute_id: !isValidWbn ? null : (record.chute_id || delhivery?.chute_id || null),
  };
};

// 0️⃣ Authentication routes
router.post("/auth/signup", authController.signup);
router.post("/auth/login", authController.login);
router.get("/auth/me", authController.me);

// 1️⃣ Handheld Hardware Barcode Scanner Processing Line
router.post("/shipments", shipmentController.processScan);

// 2️⃣ Solidify and Clear Active Outbound Manifests Endpoint
router.post("/bags/close-and-attach", bagController.handleBagCloseAndAttach);

// 3️⃣ 🌟 SPREADSHEET MATRIX CONFIGURATION UPLOAD GATEWAY
// The key 'config_file' must align perfectly with what your frontend clicks send over
router.post("/chutes/upload-config", upload.single("config_file"), chuteController.uploadSortPlan);

// 3B️⃣ PTL RESOLUTION MATRIX CONFIGURATION UPLOAD GATEWAY
router.post("/ptl/upload-config", upload.single("config_file"), ptlController.uploadPtlPlan);

// 4️⃣ 👁️ DYNAMIC ROUTE PLAN VIEW MATRIX GATEWAY
// ✅ FIXED PATH: Added "/chutes" to match frontend query routing expectations perfectly
// src/routes/shipmentRoutes.js (Update section #4)

// A. GET /api/chutes/view-config - Fetches specific data isolated by a chute profile token
router.get("/chutes/view-config", async (req, res) => {
  try {
    const db = require("../config/db");
    const targetFilename = req.query.filename || req.query.chute_id;

    if (!targetFilename) {
      return res.status(400).json({ success: false, error: "filename parameter is missing." });
    }

    // Pull rows matching only the selected configuration file name
    const queryResult = await db.query(
      `SELECT
         id,
         ndc_code,
         mapped_ndc_code,
         mode,
         priority,
         volume,
         client,
         bag_type,
         bag_identifier,
         chute_id,
         ptl_cutoff_time
       FROM setup_sortplan
       WHERE filename = $1
       ORDER BY id ASC LIMIT 500;`,
      [targetFilename]
    );

    const formattedRows = queryResult.rows.map(row => ({
      "Rule ID": row.id,
      "NDC_CODE": row.ndc_code || "N/A",
      "MAPPED_NDC_CODE": row.mapped_ndc_code || "N/A",
      "MODE": row.mode || "ANY",
      "PRIORITY": row.priority || "ANY",
      "VOLUME": row.volume || "ANY",
      "CLIENT": row.client || "ANY",
      "BAG_TYPE": row.bag_type || "ANY",
      "BAG_IDENTIFIER": row.bag_identifier || "ANY",
      "CHUTE_ID": row.chute_id || "ANY",
      "PTL_CUTOFF_TIME": row.ptl_cutoff_time || "ANY"
    }));

    return res.status(200).json({
      success: true,
      data: formattedRows
    });
  } catch (error) {
    console.error("Matrix extraction engine failed for target profile:", error);
    return res.status(500).json({ success: false, error: "Could not read setup_sortplan records from database." });
  }
});

// B. GET /api/chutes/profiles - Bonus utility to fetch a clean summary list of unique chute profiles
router.get("/chutes/profiles", async (req, res) => {
  try {
    const db = require("../config/db");
    const result = await db.query(
      "SELECT filename, COUNT(*) as rules_count, MAX(id) as last_entry_id FROM setup_sortplan GROUP BY filename ORDER BY last_entry_id DESC;"
    );
    return res.status(200).json({ success: true, profiles: result.rows });
  } catch (err) {
    console.error("Profiles registry fetch failed:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// B2. GET /api/ptl/profiles - Bonus utility to fetch a clean summary list of unique PTL profiles
router.get("/ptl/profiles", ptlController.getPtlPlanProfiles);

// B3. GET /api/ptl/view-config - Fetches specific data isolated by a PTL profile token
router.get("/ptl/view-config", ptlController.viewPtlPlanConfig);

// 5️⃣ Send parcel logs cleanly to the frontend using the direct database pool execution
router.get("/shipments", async (req, res) => {
  try {
    const pool = require("../config/db");
    const result = await pool.query("SELECT * FROM shipments ORDER BY created_at DESC LIMIT 100");
    res.json(result.rows.map(sanitizeShipmentForUi));
  } catch (err) {
    res.status(500).json({ error: "Database fetch failed: " + err.message });
  }
});

// 6️⃣ Simple test route
router.get("/test-simple", (req, res) => {
  console.log("🚀 TEST-SIMPLE route CALLED");
  res.json({ success: true, message: "Test route works" });
});

// 6️⃣ Fetch PTL/Bag Management Data
router.get("/ptl", async (req, res) => {
  console.log("🚀 PTL route handler entered - checking DB");
  try {
    const pool = require("../config/db");
    
    // Fetch all PTL records with their bag codes, counts and seal metadata
    const result = await pool.query(`
      SELECT 
        ptl_id,
        bag_code,
        awb_count,
        first_drop,
        sealed_at,
        seal_number,
        destination,
        awb_list,
        created_at,
        updated_at
      FROM ptl_ids
      ORDER BY ptl_id ASC;
    `);

    // Format response: all bags are REGULAR by default, not determined by awb_count
    const formattedData = result.rows.map(row => ({
      id: row.ptl_id,
      bagCode: row.bag_code,
      type: "REGULAR",
      ptlId: row.ptl_id,
      rejectionCodes: [],
      updatedAt: new Date(row.updated_at).toLocaleString("en-IN", { hour12: true }),
      awbCount: row.awb_count,
      createdAt: row.created_at,
      rawUpdatedAt: row.updated_at,
      firstDrop: row.first_drop,
      sealedAt: row.sealed_at,
      sealNumber: row.seal_number,
      destination: row.destination,
      awbList: row.awb_list || []
    }));

    res.status(200).json({
      success: true,
      data: formattedData,
      total: formattedData.length
    });
  } catch (err) {
    console.error("PTL Management fetch failed:", err);
    res.status(500).json({ 
      success: false, 
      error: "Failed to fetch PTL management data: " + err.message 
    });
  }
});

const normalizeBagCodeToPtlId = (bagCode) => {
  if (!bagCode || typeof bagCode !== 'string') return null;
  const match = bagCode.toUpperCase().trim().match(/^D(\d{3,4})$/);
  if (!match) return null;
  return match[1].padStart(4, '0');
};

const sealBagByPtl = async (client, ptlId, sealNumber, operator) => {
  const ptlSelect = await client.query(`
    SELECT ptl_id, chute_id, destination, first_drop, awb_count, awb_list
    FROM ptl_ids
    WHERE ptl_id = $1
    FOR UPDATE;
  `, [ptlId]);

  if (ptlSelect.rowCount === 0) {
    const error = new Error('PTL not found');
    error.status = 404;
    throw error;
  }

  const ptlRecord = ptlSelect.rows[0];
  const ptlAwbList = Array.isArray(ptlRecord.awb_list)
    ? ptlRecord.awb_list.map(String).map(v => v.trim()).filter(Boolean)
    : [];

  console.log('sealBagByPtl debug', { ptlId, chute_id: ptlRecord.chute_id, ptlAwbList });

  // Remove all scan history rows for this chute when the bag is cleared.
  await client.query(`
    DELETE FROM chute_scan_history
    WHERE chute_id = $1;
  `, [ptlId]);

  // Capture shipments before removing their chute binding so we can log sealed AWBs.
  const shipmentsResult = await client.query(`
    SELECT wbn, chute_id, bag_id
    FROM shipments
    WHERE wbn IS NOT NULL
      AND (
        chute_id = $1
        OR payload->'delhivery'->>'chute_id' = $1
        OR payload->'scan'->>'chute_id' = $1
        OR bag_id = $2
        OR wbn = ANY($3)
      );
  `, [ptlId, ptlRecord.chute_id, ptlAwbList]);

  console.log('sealBagByPtl debug shipmentsResult', shipmentsResult.rows.length, shipmentsResult.rows);

  const awbMap = new Map();
  shipmentsResult.rows.forEach((row) => {
    const wbn = String(row.wbn || '').trim();
    if (!wbn) return;

    const chuteId = row.chute_id || (String(row.bag_id || '').trim().toUpperCase() === String(ptlRecord.chute_id || '').trim().toUpperCase() ? ptlId : null);
    awbMap.set(wbn, { wbn, chute_id: chuteId });
  });

  ptlAwbList.forEach((wbn) => {
    if (!awbMap.has(wbn)) {
      awbMap.set(wbn, { wbn, chute_id: ptlId });
    }
  });

  const awbListToPersist = Array.from(awbMap.keys());
  console.log('sealBagByPtl debug after merge', { awbMapSize: awbMap.size, awbListToPersist });

  await client.query(`
    UPDATE shipments
    SET chute_id = NULL,
        updated_at = NOW()
    WHERE chute_id = $1
       OR bag_id = $2
       OR wbn = ANY($3);
  `, [ptlId, ptlRecord.chute_id, ptlAwbList]);

  const sealedAt = new Date();
  const result = await client.query(`
    UPDATE ptl_ids
    SET seal_number = $1,
        sealed_at = $2,
        awb_list = $3,
        awb_count = $4,
        is_cutoff_triggered = FALSE,
        cutoff_triggered_at = NULL,
        bca_state_entered_at = NULL,
        updated_at = NOW()
    WHERE ptl_id = $5
    RETURNING ptl_id, chute_id, awb_count, first_drop, sealed_at, seal_number, destination, awb_list, created_at, updated_at;
  `, [sealNumber, sealedAt, [], 0, ptlId]);

  if (result.rowCount === 0) {
    const error = new Error('PTL not found');
    error.status = 404;
    throw error;
  }
  
  // Log seal action
  console.log(`✅ Sealed bag PTL ${ptlId} with seal number ${sealNumber}. Removed chute binding from shipments while preserving their SORTED/REJECTED status.`);

  await client.query(`
    INSERT INTO sealed_bags (
      ptl_id,
      bag_code,
      seal_number,
      destination,
      operator,
      first_drop,
      sealed_at,
      awb_count,
      awb_list
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9);
  `, [
    ptlRecord.ptl_id,
    ptlRecord.chute_id,
    sealNumber,
    ptlRecord.destination,
    operator || null,
    ptlRecord.first_drop,
    sealedAt,
    awbListToPersist.length,
    awbListToPersist
  ]);

  if (awbMap.size > 0) {
    const insertValues = Array.from(awbMap.values()).map((row) => [row.wbn, row.chute_id || ptlId, ptlRecord.chute_id, sealedAt]);
    const valuesSql = insertValues.map((_, idx) => `($${idx * 4 + 1}, $${idx * 4 + 2}, $${idx * 4 + 3}, $${idx * 4 + 4})`).join(', ');
    const flatValues = insertValues.flat();

    await client.query(`
      INSERT INTO sealed_awb (wbn, chute_id, bag_code, seal_time)
      VALUES ${valuesSql};
    `, flatValues);
  }

  return result.rows[0];
};

// Seal a PTL/bag by assigning a seal number and stamping sealed_at
router.post('/ptl/:ptlId/seal', async (req, res) => {
  try {
    const pool = require('../config/db');
    const client = await pool.connect();
    const { ptlId } = req.params;
    const { sealNumber, operator } = req.body;

    if (!sealNumber) return res.status(400).json({ success: false, error: 'sealNumber is required in body' });

    try {
      await client.query('BEGIN');
      const data = await sealBagByPtl(client, ptlId, sealNumber, operator);
      await client.query('COMMIT');
      return res.status(200).json({ success: true, data });
    } catch (err) {
      await client.query('ROLLBACK');
      if (err.status === 404) return res.status(404).json({ success: false, error: err.message });
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Seal PTL error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/bags/close', async (req, res) => {
  try {
    const pool = require('../config/db');
    const client = await pool.connect();
    const { bagCode, sealNumber, operator } = req.body;
    const ptlId = normalizeBagCodeToPtlId(bagCode);

    if (!bagCode || !sealNumber || !ptlId) {
      return res.status(400).json({ success: false, error: 'bagCode and sealNumber are required. Use D001 or D0001 format.' });
    }

    try {
      await client.query('BEGIN');
      const data = await sealBagByPtl(client, ptlId, sealNumber, operator);
      await client.query('COMMIT');
      return res.status(200).json({ success: true, data });
    } catch (err) {
      await client.query('ROLLBACK');
      if (err.status === 404) return res.status(404).json({ success: false, error: err.message });
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Close bag error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Fetch sealed bag events history
router.get('/sealed-bags', async (req, res) => {
  try {
    const pool = require('../config/db');
    const result = await pool.query(`
      SELECT id, ptl_id, bag_code, seal_number, destination, operator, first_drop, sealed_at, awb_count, awb_list, created_at, updated_at
      FROM sealed_bags
      ORDER BY sealed_at DESC
      LIMIT 200;
    `);

    return res.status(200).json({ success: true, data: result.rows, total: result.rows.length });
  } catch (err) {
    console.error('Fetch sealed bags error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Fetch sealed AWB records for closed bags
router.get('/sealed-awbs', async (req, res) => {
  try {
    const pool = require('../config/db');
    const result = await pool.query(`
      SELECT id, wbn, chute_id, bag_code, seal_time, created_at, updated_at
      FROM sealed_awb
      ORDER BY seal_time DESC
      LIMIT 500;
    `);
    return res.status(200).json({ success: true, data: result.rows, total: result.rows.length });
  } catch (err) {
    console.error('Fetch sealed AWBs error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Unseal a PTL/bag by clearing seal_number and sealed_at
router.post('/ptl/:ptlId/unseal', async (req, res) => {
  try {
    const pool = require('../config/db');
    const { ptlId } = req.params;

    const result = await pool.query(`
      UPDATE ptl_ids
      SET seal_number = NULL, sealed_at = NULL, updated_at = NOW()
      WHERE ptl_id = $1
      RETURNING ptl_id, bag_code, awb_count, first_drop, sealed_at, seal_number, destination, awb_list, created_at, updated_at;
    `, [ptlId]);

    if (result.rowCount === 0) return res.status(404).json({ success: false, error: 'PTL not found' });

    return res.status(200).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Unseal PTL error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 7️⃣ Fetch WBNs for a specific PTL/Chute ID
router.get("/ptl/:ptlId/waybills", async (req, res) => {
  try {
    const pool = require("../config/db");
    const { ptlId } = req.params;

    // Query shipments table for WBNs assigned to this chute
    const result = await pool.query(
      `SELECT wbn, created_at FROM shipments WHERE chute_id = $1 ORDER BY created_at DESC LIMIT 500;`,
      [ptlId]
    );

    const waybills = result.rows.map(row => ({
      wbn: row.wbn,
      createdAt: row.created_at ? new Date(row.created_at).toLocaleString("en-IN", { hour12: true }) : "N/A"
    }));

    const awbList = waybills.map(item => String(item.wbn || "").trim()).filter(Boolean);
    const normalizedPtlId = String(ptlId || "").trim();
    const updateResult = await pool.query(
      `UPDATE ptl_ids
       SET awb_list = $2::text[],
           awb_count = $3,
           updated_at = NOW()
       WHERE ptl_id = $1`,
      [normalizedPtlId, awbList.length ? awbList : [], awbList.length]
    );

    if (updateResult.rowCount === 0) {
      console.warn(`PTL update warning: no ptl_ids row found for ptl_id="${normalizedPtlId}"`);
    }

    res.status(200).json({
      success: true,
      ptlId: normalizedPtlId,
      waybills,
      total: waybills.length
    });
  } catch (err) {
    console.error("WBN fetch error:", err);
    res.status(500).json({ 
      success: false, 
      error: "Failed to fetch waybills: " + err.message 
    });
  }
});

/**
 * PTL (Pick-to-Light) Control Endpoint
 * Activates the PTL light for a given chute ID
 * Displays the number of shipments (awb_count) in that bag
 * Supports dynamic light colors (green for odd counts, orange for even counts)
 */
router.post('/ptl-activate', async (req, res) => {
  let normalizedChuteId = null;
  let awbCount = 0;
  let scanStartTime = null;
  let routeStartTime = Date.now();
  
  try {
    const { activatePtlChute } = require("../services/ptlController");
    const db = require("../config/db");
    
    // ⏱️ Extract scanStartTime for end-to-end timing from button click to PTL light ON
    const { chuteId, lightColor, awbCount: requestedAwbCount } = req.body;
    scanStartTime = req.body.scanStartTime || null;
    // routeStartTime already set at top level
    
    // DEBUG: Return request body to verify route is being executed
    if (process.env.DEBUG_PTL === 'true') {
      return res.status(200).json({
        debug: true,
        received: { chuteId, lightColor, requestedAwbCount, scanStartTime },
        body: req.body,
        msg: "DEBUG MODE - Route is being executed"
      });
    }
    
    if (!chuteId) {
      return res.status(400).json({
        success: false,
        error: "Missing chuteId in request body"
      });
    }

    normalizedChuteId = String(chuteId).trim();
    
    // DEBUG: Include raw request data in response to see what's being received
    const debugInfo = {
      receivedAwbCount: requestedAwbCount,
      type: typeof requestedAwbCount,
      isUndefined: requestedAwbCount === undefined,
      isNull: requestedAwbCount === null,
      fullBody: req.body,
      scanStartTime: scanStartTime || null,
      routeStartTime: routeStartTime
    };
    
    // Use explicit awbCount if provided, otherwise query database
    if (requestedAwbCount !== undefined && requestedAwbCount !== null) {
      awbCount = Number(requestedAwbCount);
    } else {
      // Query awb_count from database
      try {
        const ptlResult = await db.query(
          `SELECT awb_count FROM ptl_ids WHERE ptl_id = $1 LIMIT 1`,
          [normalizedChuteId]
        );
        
        if (ptlResult.rows.length > 0) {
          awbCount = ptlResult.rows[0].awb_count || 0;
        } else {
          // Fallback: count shipments
          const shipmentResult = await db.query(
            `SELECT COUNT(*) as count FROM shipments WHERE chute_id = $1`,
            [normalizedChuteId]
          );
          awbCount = shipmentResult.rows[0]?.count || 0;
        }
      } catch (dbErr) {
        console.error(`[PTL-ROUTE] Database error:`, dbErr.message);
        awbCount = 0;
      }
    }

    // Activate PTL hardware
    const displayValue = req.body.displayValue || String(awbCount).padStart(6, ' ');
    const result = await activatePtlChute(normalizedChuteId, displayValue, lightColor || "green");
    const routeEndTime = Date.now();
    
    // ⏱️ Calculate TOTAL end-to-end time from button click (scanStartTime) to PTL light ON
    // This is the honest, accurate measurement of the complete flow
    let totalEndToEndTime = 0;
    if (scanStartTime && typeof scanStartTime === 'number') {
      totalEndToEndTime = routeEndTime - scanStartTime;
    }
    
    // Build and send response carefully
    const response = {
      success: true,
      data: {
        success: result.success || true,
        chuteId: String(result.chuteId || normalizedChuteId),
        nodeNumber: result.nodeNumber || 0,
        displayValue: result.displayValue || displayValue,
        lightColor: String(result.lightColor || "GREEN"),
        elapsedTime: result.elapsedTime || 0,
        // ⏱️ New field: Total end-to-end time from button click to PTL light ON (honest measurement)
        totalEndToEndTime: totalEndToEndTime,
        // Timing breakdown for transparency
        timingBreakdown: {
          hardwareCommunicationTime: result.elapsedTime || 0,
          backendProcessingTime: routeStartTime ? (routeEndTime - routeStartTime) : 0,
          totalButtonClickToLightON: totalEndToEndTime
        },
        message: String(result.message || "PTL activated successfully")
      },
      debug: debugInfo
    };

    // 📊 Log timing for monitoring
    console.log(`[PTL-ROUTE] ⏱️ TIMING SUMMARY:`);
    console.log(`[PTL-ROUTE]   Scan button clicked at: ${scanStartTime || 'N/A'}`);
    console.log(`[PTL-ROUTE]   Backend route started at: ${routeStartTime}`);
    console.log(`[PTL-ROUTE]   Hardware communication: ${result.elapsedTime || 0}ms`);
    console.log(`[PTL-ROUTE]   Backend processing time: ${routeEndTime - routeStartTime}ms`);
    console.log(`[PTL-ROUTE]   ✅ TOTAL TIME (Button Click → PTL Light ON): ${totalEndToEndTime}ms`);

    return res.status(200).json(response);

  } catch (error) {
    const routeEndTime = Date.now();
    
    console.error(`[PTL-ROUTE] ❌ Error:`, error.code || error.message);
    
    const errorMsg = String(error.message || "Hardware activation failed");
    const suggestions = [];
    
    // ⏱️ Calculate timing even on error
    let totalEndToEndTime = 0;
    if (scanStartTime && typeof scanStartTime === 'number') {
      totalEndToEndTime = routeEndTime - scanStartTime;
    }
    
    if (error.code === 'ECONNREFUSED') {
      suggestions.push("Check if PTL hardware (AT500 controller) is powered ON");
      suggestions.push("Verify network connectivity to 10.0.50.100:4660");
    } else if (error.code === 'HARDWARE_TIMEOUT') {
      suggestions.push("Hardware is not responding within 5 seconds");
      suggestions.push("Check if PTL hardware is running properly");
    } else if (error.code === 'HARDWARE_ERROR') {
      suggestions.push("Check hardware power and network connections");
    }

    // 📊 Log timing even on error
    console.log(`[PTL-ROUTE] ⏱️ TIMING AT ERROR:`);
    console.log(`[PTL-ROUTE]   Scan button clicked at: ${scanStartTime || 'N/A'}`);
    console.log(`[PTL-ROUTE]   Backend route started at: ${routeStartTime}`);
    console.log(`[PTL-ROUTE]   Error occurred at: ${routeEndTime}`);
    console.log(`[PTL-ROUTE]   Time to error: ${totalEndToEndTime}ms`);

    return res.status(500).json({
      success: false,
      error: errorMsg,
      chute: normalizedChuteId,
      awbCount: awbCount,
      errorCode: error.code || "UNKNOWN",
      suggestions: suggestions,
      // ⏱️ Include timing even on error
      timing: {
        scanStartTime: scanStartTime || null,
        routeStartTime: routeStartTime,
        routeEndTime: routeEndTime,
        timeToError: totalEndToEndTime,
        timingBreakdown: {
          backendProcessingTime: routeEndTime - routeStartTime,
          totalTimeBeforeError: totalEndToEndTime
        }
      }
    });
  }
});


// ✅ OPTIMIZATION: Cache Performance Monitoring Endpoints
/**
 * Get cache statistics for API response caching
 * Shows hit rate, size, and performance metrics
 */
router.get("/cache/stats", (req, res) => {
  const { apiCache } = require("../services/shipmentService");
  const stats = apiCache.getStats();
  return res.status(200).json({
    success: true,
    cache_stats: {
      ...stats,
      message: "API cache performance metrics (Delhivery API responses cached for 30 minutes)"
    }
  });
});

/**
 * Clear the API cache (admin endpoint for testing/maintenance)
 */
router.post("/cache/clear", (req, res) => {
  const { apiCache } = require("../services/shipmentService");
  apiCache.clear();
  return res.status(200).json({
    success: true,
    message: "API cache cleared"
  });
});

// ============================================
// CHUTE SCAN TRACKING ENDPOINTS
// ============================================

/**
 * GET /api/chute/:chuteId/scan-history
 * Get scan history and current count for a chute
 */
router.get("/chute/:chuteId/scan-history", async (req, res) => {
  try {
    const { chuteId } = req.params;
    
    const db = require("../config/db");
    
    // Get total count
    const totalResult = await db.query(
      "SELECT total_scans FROM chute_totals WHERE chute_id = $1",
      [chuteId]
    );
    
    const totalScans = totalResult.rows[0]?.total_scans || 0;
    
    // Get recent scans
    const scansResult = await db.query(
      `SELECT wbn, scan_count, light_color, scanned_at 
       FROM chute_scan_history 
       WHERE chute_id = $1 
       ORDER BY scanned_at DESC 
       LIMIT 20`,
      [chuteId]
    );
    
    // Get next expected color
    const nextCount = totalScans + 1;
    const nextColor = nextCount % 2 === 1 ? "green" : "orange";
    
    res.status(200).json({
      success: true,
      chuteId,
      totalScans,
      nextExpectedColor: nextColor,
      recentScans: scansResult.rows,
    });
  } catch (error) {
    console.error("Error fetching chute scan history:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/chute/all/scan-stats
 * Get scan statistics for all chutes
 */
router.get("/chute/all/scan-stats", async (req, res) => {
  try {
    const db = require("../config/db");
    
    const result = await db.query(
      `SELECT 
        ct.chute_id,
        ct.total_scans,
        COUNT(DISTINCT csh.wbn) as unique_wbns,
        ct.last_updated
       FROM chute_totals ct
       LEFT JOIN chute_scan_history csh ON ct.chute_id = csh.chute_id
       GROUP BY ct.chute_id, ct.total_scans, ct.last_updated
       ORDER BY ct.chute_id`
    );
    
    const stats = result.rows.map(row => ({
      chuteId: row.chute_id,
      totalScans: row.total_scans,
      uniqueWBNs: row.unique_wbns || 0,
      lastUpdated: row.last_updated,
      nextExpectedColor: ((row.total_scans || 0) + 1) % 2 === 1 ? "green" : "orange",
    }));
    
    res.status(200).json({
      success: true,
      chuteStats: stats,
    });
  } catch (error) {
    console.error("Error fetching chute scan stats:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// 👇 Print route count AFTER all routes are registered
console.log("🔥 All routes registered. Total:", router.stack.filter(r => r.route).length);
const routePaths = router.stack.filter(r => r.route).map(r => r.route.path);
console.log("🔥 Routes:", routePaths);

module.exports = router;