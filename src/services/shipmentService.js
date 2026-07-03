const db = require("../config/db");
const axios = require("axios");
const WTagTestClient = require("./wtagtestClient");
const { activatePtlChute, chuteIdToNodeNumber } = require("./ptlController");
const { isCurrentTimeInCutoffWindow, getBCAResponse } = require("../utils/bcaUtils");

// Initialize wtagtest client with environment configuration
const wtagClient = new WTagTestClient(
  process.env.WTAGTEST_IP || "10.0.50.100",
  parseInt(process.env.WTAGTEST_PORT || "9002"),
  parseInt(process.env.WTAGTEST_TIMEOUT || "3000")  // Reduced from 5000ms to 3000ms for faster timeout
);

// Check if wtagtest is enabled in environment
if (process.env.WTAGTEST_ENABLED === "false") {
  wtagClient.setEnabled(false);
  console.log("ℹ️  wtagtest client disabled via WTAGTEST_ENABLED=false");
}

// ====== OPTIMIZATION: In-Memory Caching Layer ======
/**
 * Simple LRU-like API response cache with TTL
 * Caches Delhivery API responses for 30 minutes
 */
class SimpleLRUCache {
  constructor(maxSize = 5000, ttlMs = 30 * 60 * 1000) {
    this.maxSize = maxSize;
    this.ttlMs = ttlMs;
    this.cache = new Map();
    this.stats = { hits: 0, misses: 0, evictions: 0 };
  }

  get(key) {
    const entry = this.cache.get(key);
    if (!entry) {
      this.stats.misses++;
      return null;
    }

    // Check TTL
    if (Date.now() - entry.timestamp > this.ttlMs) {
      this.cache.delete(key);
      this.stats.misses++;
      return null;
    }

    this.stats.hits++;
    return entry.value;
  }

  set(key, value) {
    // Evict if at capacity
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
      this.stats.evictions++;
    }

    this.cache.set(key, {
      value,
      timestamp: Date.now()
    });
  }

  getStats() {
    const total = this.stats.hits + this.stats.misses;
    const hitRate = total > 0 ? ((this.stats.hits / total) * 100).toFixed(1) : 0;
    return {
      ...this.stats,
      hitRate: `${hitRate}%`,
      size: this.cache.size
    };
  }

  clear() {
    this.cache.clear();
  }
}

const apiCache = new SimpleLRUCache(5000, 30 * 60 * 1000);

// Per-chute light sequence for the scanner flow.
// The first scan of a newly selected chute should be GREEN.
// The next scan for that same chute should be ORANGE, then GREEN, and so on.
// ====== ORANGE LIGHT LOGIC: Database-driven color alternation per chute ======
// When scanning shipments:
// 1. First scan of any chute (or after returning from another chute) → GREEN
// 2. Same chute, different shipment → ORANGE (alternates GREEN ↔ ORANGE)

// ====== OPTIMIZATION: Config Cache with Indexed Lookups ======
/**
 * In-memory config cache loaded at startup
 * Provides fast indexed lookups without iterating all rows
 */
class ConfigCache {
  constructor() {
    this.rows = [];
    this.loaded = false;
    this.loading = false;
  }

  async load() {
    if (this.loaded || this.loading) return;

    this.loading = true;
    try {
      const result = await db.query(
        `SELECT id, ndc_code, mapped_ndc_code, mode, client, chute_id FROM setup_sortplan ORDER BY id ASC`
      );
      this.rows = result.rows;
      this.loaded = true;
      console.log(`✅ [PERF] Config cache loaded: ${this.rows.length} rules`);
    } catch (err) {
      console.error("❌ Failed to load config cache:", err.message);
      this.loading = false;
    }
  }

  async ensureLoaded() {
    if (!this.loaded) await this.load();
  }

  getRows() {
    return this.rows;
  }

  clear() {
    this.rows = [];
    this.loaded = false;
  }
}

const configCache = new ConfigCache();

// Load config cache on module initialization
configCache.load().catch(err => console.error("Failed to pre-load config cache:", err));

const DELHIVERY_WBN_REGEX = /^S?[0-9]{11,16}$|^[A-Z]{2}\d{9}[A-Z]{2}$|^1[0-9]{27}$|^\d{20}00\d{12}$|^[A-Z]{2}\d{10}$/;

const normalizeText = (value) =>
  String(value ?? "")
    .normalize("NFKC")
    .replace(/\uFEFF/g, "")
    .replace(/[^a-z0-9]+/gi, "")
    .toLowerCase();

const isValidChuteId = (value) => /^\d{4}$/.test(String(value ?? "").trim());
const isTruthy = (value) => value === true || value === "true" || value === 1 || value === "1";
const isFalsy = (value) => value === false || value === "false" || value === 0 || value === "0";

const isHvRejectedShipment = (shipmentData = {}) => {
  const xrayFlag = shipmentData.xray ?? shipmentData.Xray ?? shipmentData.xray_flag ?? shipmentData.xrayFlag;
  const xrayCsFlag = shipmentData.xraycs ?? shipmentData.xrayCs ?? shipmentData.xray_cs ?? shipmentData.xrayCsFlag;
  return isTruthy(xrayFlag) && isFalsy(xrayCsFlag);
};

const isUnexpectedShipment = (shipmentData = {}) => {
  const expectedValue = shipmentData.expected ?? shipmentData.expected_flag ?? shipmentData.expectedBag ?? shipmentData.expected_bag ?? shipmentData.is_expected;
  return expectedValue === false || expectedValue === "false" || expectedValue === 0 || expectedValue === "0";
};

const isAirRestrictedShipment = (shipmentData = {}) => {
  const arFlag = shipmentData.ar ?? shipmentData.AR ?? shipmentData.air_restricted ?? shipmentData.airRestricted;
  const motValue = String(shipmentData.mot ?? shipmentData.mode ?? "").trim().toLowerCase();
  const znValue = String(shipmentData.zn ?? shipmentData.zone ?? "").trim().toLowerCase();

  return isTruthy(arFlag) && motValue === "e" && znValue !== "a" && znValue !== "b";
};

const isNszRejectedShipment = (shipmentData = {}) => {
  const status = String(shipmentData.st ?? shipmentData.status ?? "").trim().toUpperCase();
  const cnValue = String(shipmentData.cn ?? shipmentData.city ?? shipmentData.ndc_code ?? "").trim().toUpperCase();
  return status === "UD" && cnValue === "NSZ";
};

/**
 * Send chute_id to external wtagtest software
 * ✅ OPTIMIZATION: Made fire-and-forget (does NOT await in critical path)
 * Errors are logged but don't block the response
 * @param {string} chuteId - The chute ID to send (e.g., "0023")
 * @param {string} wbn - The waybill number (for logging)
 * @returns {void} - Fires notification in background without blocking
 */
const notifyWTagTestOfChuteAssignment = (chuteId, wbn) => {
  // Skip if no valid chute_id
  if (!chuteId || !isValidChuteId(chuteId)) {
    console.warn(`[wtagtest] Skipping notification: invalid chute_id "${chuteId}" for WBN ${wbn}`);
    return;
  }

  // ✅ OPTIMIZATION: Fire notification in background without awaiting
  setImmediate(async () => {
    try {
      console.log(`[wtagtest] Notifying wtagtest of chute assignment for WBN ${wbn}: chute_id=${chuteId}`);
      const result = await wtagClient.sendWithRetry(chuteId, parseInt(process.env.WTAGTEST_RETRY_COUNT || "1"));
      console.log(`✅ [wtagtest] Successfully notified for WBN ${wbn}. Node sent: ${result.nodeValue}`);
    } catch (err) {
      // Log but don't fail - wtagtest is secondary system
      console.warn(`⚠️  [wtagtest] Failed to notify for WBN ${wbn}: ${err.error || err.message || err}`);
      console.warn(`   Chute assignment succeeded locally, but wtagtest notification failed. This is non-critical.`);
    }
  });
};

const saveRejectionRecord = async (shipmentData, wbn, reason, status = "REJECTED") => {
  const payload = {
    source: `${reason.toLowerCase()}_rejection`,
    scan: shipmentData,
    delhivery: {
      ...shipmentData,
      wbn,
      st: status,
      reason,
      chute_id: null,
    },
    fetched_at: new Date().toISOString(),
    warning:
      reason === "DNF"
        ? "Valid AWB format but Delhivery lookup returned no parcel data."
        : reason === "NSZ"
          ? "Shipment was marked UD with CN=NSZ and rejected under NSZ."
          : reason === "LMM"
            ? "No matching chute configuration was found for the shipment's cn/mot/client combination."
            : "Rejection was applied by the shipment rule engine.",
  };

  const query = `
    INSERT INTO shipments (wbn, oid, cn, pin, cl, mot, st, rcn, chute_id, payload, sorted, sorted_at, created_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::text, $10::jsonb, (CASE WHEN $9::text IS NOT NULL THEN TRUE ELSE FALSE END), (CASE WHEN $9::text IS NOT NULL THEN NOW() ELSE NULL END), NOW())
    ON CONFLICT (wbn) DO UPDATE SET
      st = EXCLUDED.st,
      cn = EXCLUDED.cn,
      pin = EXCLUDED.pin,
      chute_id = EXCLUDED.chute_id,
      payload = EXCLUDED.payload,
      -- When a chute is assigned, mark sorted and stamp sorted_at
      sorted = CASE WHEN EXCLUDED.chute_id IS NOT NULL THEN TRUE ELSE shipments.sorted END,
      sorted_at = CASE WHEN EXCLUDED.chute_id IS NOT NULL THEN NOW() ELSE shipments.sorted_at END,
      updated_at = NOW()
    RETURNING *;
  `;

  const values = [
    wbn,
    shipmentData.oid || `ORD-${wbn}`,
    shipmentData.cn || "General Hub",
    shipmentData.pin || "000000",
    shipmentData.cl || "Amazon",
    shipmentData.mot || "E",
    status,
    shipmentData.rcn || "General Hub",
    null,
    payload,
  ];

  const saved = await db.query(query, values);
  const savedRecord = saved.rows[0] || {};

  await upsertSoftDataRecord({
    ...savedRecord,
    chute_id: null,
    reason,
    st: status,
    payload,
  });

  return {
    ...savedRecord,
    chute_id: null,
    reason,
    st: status,
    payload,
  };
};

const fetchLiveDelhiveryParcel = async (wbn) => {
  // ✅ OPTIMIZATION: Check cache first
  const cached = apiCache.get(wbn);
  if (cached) {
    console.log(`[CACHE HIT] API response for WBN ${wbn} found in memory (${apiCache.getStats().hits} total hits)`);
    return cached;
  }

  let token = process.env.DELHIVERY_TOKEN || "";
  if (token && !token.startsWith("Bearer ") && token.trim() !== "") {
    token = `Bearer ${token}`;
  }

  const apiBaseUrl = process.env.DELHIVERY_API_URL || "https://hq.delhivery.com/api/p/search";
  let apiUrl = apiBaseUrl;
  let params = { wbns: wbn };

  if (apiBaseUrl.includes("{wbn}")) {
    apiUrl = apiBaseUrl.replace("{wbn}", encodeURIComponent(wbn));
    params = null;
  } else if (!apiBaseUrl.includes("/api/p/search")) {
    apiUrl = apiBaseUrl.replace(/\/+$/, "") + `/${encodeURIComponent(wbn)}`;
    params = null;
  }

  console.log(`[DELHIVERY FETCH] URL=${apiUrl} params=${JSON.stringify(params)} tokenPresent=${token && token.trim() !== ""}`);

  try {
    const config = {
      params,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      timeout: 10000,
    };

    if (token && token.trim() !== "") {
      config.headers.Authorization = token;
    }

    const apiResponse = await axios.get(apiUrl, config);
    console.log(`[FETCH-LIVE] 📡 API URL: ${apiUrl}`);
    console.log(`[FETCH-LIVE] 📊 API Response Status: ${apiResponse.data?.status}`);
    console.log(`[FETCH-LIVE] 🔍 API Response: ${JSON.stringify(apiResponse.data)}`);

    if (apiResponse.data && apiResponse.data.status === 1) {
      // Try new format first (data array)
      let parcel = null;
      if (Array.isArray(apiResponse.data.data) && apiResponse.data.data.length > 0) {
        parcel = apiResponse.data.data[0];
        console.log(`[FETCH-LIVE] ✅ Using new API format (data array)`);
      }
      // Fall back to legacy format (result array)
      else if (Array.isArray(apiResponse.data.result) && apiResponse.data.result.length > 0) {
        parcel = apiResponse.data.result[0];
        console.log(`[FETCH-LIVE] ✅ Using legacy API format (result array)`);
      }

      if (parcel) {
        // ✅ OPTIMIZATION: Cache the successful API response
        apiCache.set(wbn, parcel);
        console.log(`[FETCH-LIVE] ✅ SUCCESS - Cached parcel for WBN ${wbn}`);
        return parcel;
      } else {
        console.log(`[FETCH-LIVE] ⚠️  FALLBACK TRIGGERED - Empty result in API response`);
        if (apiResponse.data?.error?.length > 0) {
          console.log(`[FETCH-LIVE] 📋 API Error: ${JSON.stringify(apiResponse.data.error)}`);
        }
      }
    } else {
      console.log(`[FETCH-LIVE] ⚠️  FALLBACK TRIGGERED - API status !== 1`);
      if (apiResponse.data?.error) {
        console.log(`[FETCH-LIVE] 📋 API Error: ${JSON.stringify(apiResponse.data.error)}`);
      }
    }
  } catch (apiError) {
    console.error("❌ [FETCH-LIVE] API CONNECTION FAILURE:");
    console.error(`[FETCH-LIVE] Status Code: ${apiError.response?.status || "NO_RESPONSE"}`);
    console.error(`[FETCH-LIVE] Error: ${JSON.stringify(apiError.response?.data || apiError.message)}`);
  }

  console.log(`[FETCH-LIVE] 🔄 Returning null - will trigger database fallback`);
  return null;
};

/**
 * Sanitizes and inserts record data smoothly into the preloaded tracking cache.
 */
const upsertSoftDataRecord = async (record) => {
  if (!record) return null;

  const rawWbn = record.wbn || record.waybill_number || record.waybillNumber;
  const softWbn = rawWbn ? String(rawWbn).trim() : null;
  if (!softWbn) return null;

  let softOid = record.oid;
  if (!softOid || String(softOid).trim() === "") {
    softOid = `ORD-${softWbn}`;
  }

  const softRecord = {
    wbn: softWbn,
    oid: softOid,
    st: record.st || record.status || "UD",
    cn: record.cn || record.city || "General Hub",
    rcn: record.rcn || record.receiver_city || null,
    mot: record.mot || record.mode || "E",
    cl: record.cl || record.client || "Amazon",
  };

  await db.query(
    `
      INSERT INTO preloaded_soft_data (wbn, oid, st, cn, rcn, mot, cl)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (wbn) DO UPDATE SET
        oid = EXCLUDED.oid,
        st = EXCLUDED.st,
        cn = EXCLUDED.cn,
        rcn = EXCLUDED.rcn,
        mot = EXCLUDED.mot,
        cl = EXCLUDED.cl;
    `,
    [softRecord.wbn, softRecord.oid, softRecord.st, softRecord.cn, softRecord.rcn, softRecord.mot, softRecord.cl]
  );

  return softRecord;
};

/**
 * High-performance matrix engine with caching
 * ✅ OPTIMIZATION: Uses pre-loaded config cache instead of querying DB each time
 * ✅ OPTIMIZATION: Normalized values cached to avoid repeated calculations
 */
const resolveChuteIdFromConfig = async (shipmentData) => {
  const shipment = shipmentData || {};

  const status = String(shipment.st || shipment.status || "UD").trim().toUpperCase();
  const client = String(shipment.cl || shipment.client || "Amazon").trim();
  const mode = String(shipment.mot || shipment.mode || "E").trim();

  // IMPORTANT: always derive the NDC match value from the shipment's address field:
  // - st === UD => use cn
  // - otherwise => use rcn
  const ndc = String(
    status === "UD"
      ? (shipment.cn || shipment.city || shipment.adf_city || shipment.ndc_code || shipment.ndc || "")
      : (shipment.rcn || shipment.receiver_city || shipment.ndc_code || shipment.ndc || "")
  ).trim();

  const fallbackNdc = String(shipment.mapped_ndc_code || shipment.target_hub || "").trim();
  const matchValue = ndc || fallbackNdc;

  if (!matchValue || normalizeText(matchValue) === normalizeText("General Hub")) {
    return null;
  }

  try {
    // ✅ OPTIMIZATION: Ensure config cache is loaded
    await configCache.ensureLoaded();
    const rows = configCache.getRows();

    // Pre-normalize once instead of in loop
    const normalizedInputNdc = normalizeText(matchValue);
    const normalizedMode = normalizeText(mode);
    const normalizedClient = normalizeText(client);

    let bestMatch = null;

    // ✅ OPTIMIZATION: Single pass with early exit potential
    for (const row of rows) {
      const rowNdc = normalizeText(row.ndc_code || row.mapped_ndc_code || "");
      const rowMapped = normalizeText(row.mapped_ndc_code || "");
      const rowMode = normalizeText(row.mode || "");
      const rowClient = normalizeText(row.client || "");

      const ndcMatches =
        rowNdc === normalizedInputNdc ||
        rowMapped === normalizedInputNdc ||
        rowNdc === "any" ||
        rowMapped === "any";

      const modeMatches = rowMode === normalizedMode || rowMode === "any" || rowMode === "";
      const clientMatches = rowClient === normalizedClient || rowClient === "any" || rowClient === "";

      if (!ndcMatches || !modeMatches || !clientMatches) {
        continue;
      }

      const score =
        (rowNdc === normalizedInputNdc || rowMapped === normalizedInputNdc ? 4 : 0) +
        (rowMode === normalizedMode ? 2 : 0) +
        (rowClient === normalizedClient ? 1 : 0) +
        (rowNdc === "any" || rowMapped === "any" ? 0 : 0);

      if (!bestMatch || score > bestMatch.score) {
        bestMatch = { row, score };
      }
    }

    if (bestMatch) {
      const resolvedPtl = bestMatch.row.chute_id || null;
      return isValidChuteId(resolvedPtl) ? String(resolvedPtl).trim() : null;
    }
  } catch (configErr) {
    console.error("❌ Chute resolution engine failed:", configErr.message);
  }

  return null;
};

/**
 * Activate PTL hardware asynchronously without blocking the response
 * NOW WITH CORRECT COUNT - Activates immediately with correct shipment count
 */
const activatePtlAsync = (chuteId, lightColor, awbCount = 0, displayValue = null, scannerNode = null) => {
  console.log(`[PTL-ASYNC-CALLED] Function called with chuteId=${chuteId}, lightColor=${lightColor}, count=${awbCount}, displayValue=${displayValue}, scannerNode=${scannerNode}`);
  
  if (!chuteId) {
    console.error(`[PTL-ASYNC-ERROR] chuteId is null/undefined! Cannot activate PTL.`);
    return;
  }

  // Fire and forget - don't block the API response
  process.nextTick(async () => {
    try {
      const displayText = displayValue || String(awbCount).padStart(6, ' ');
      console.log(`[PTL-ASYNC] ⚡ Activating PTL for chute ${chuteId} with displayValue="${displayText}" color=${lightColor} scannerNode=${scannerNode}...`);
      // ✅ OPTIMIZED: Activate with CORRECT DISPLAY VALUE immediately
      await activatePtlChute(chuteId, displayText, lightColor, scannerNode);
      console.log(`[PTL-ASYNC] ✅ PTL activated successfully for chute ${chuteId} on scannerNode=${scannerNode}`);
    } catch (error) {
      console.error(`[PTL-ASYNC] ❌ Failed to activate PTL for chute ${chuteId}:`, error.message);
    }
  });
};

const resolvePtlPlanId = async (chuteId, scannerNode = null) => {
  const normalizedChuteId = String(chuteId || "").trim();
  const normalizedStationId = scannerNode != null ? String(scannerNode).trim() : "";

  if (!normalizedChuteId || !normalizedStationId) {
    return normalizedChuteId || null;
  }

  try {
    const mappingResult = await db.query(
      `SELECT ptl_id
       FROM setup_ptl_plan
       WHERE station_id = $1 AND chute_id = $2
       ORDER BY id DESC
       LIMIT 1`,
      [normalizedStationId, normalizedChuteId]
    );

    return mappingResult.rows[0]?.ptl_id || normalizedChuteId;
  } catch (error) {
    console.warn(`[PTL-MAP] Could not resolve PTL mapping for station ${normalizedStationId}, chute ${normalizedChuteId}:`, error.message);
    return normalizedChuteId || null;
  }
};

const syncPtlAwbListForChute = async (chuteId, scannerNode = null) => {
  if (!chuteId) {
    return { awb_count: 0, awb_list: [] };
  }

  const normalizedChuteId = String(chuteId).trim();
  const normalizedStationId = scannerNode != null ? String(scannerNode).trim() : null;
  const ptlRecordId = await resolvePtlPlanId(normalizedChuteId, scannerNode);
  const result = await db.query(
    `SELECT
       COALESCE(COUNT(*)::int, 0) AS count,
       COALESCE(ARRAY_AGG(DISTINCT wbn) FILTER (WHERE wbn IS NOT NULL), ARRAY[]::text[]) AS awb_list
     FROM shipments
     WHERE chute_id = $1`,
    [normalizedChuteId]
  );

  const row = result.rows[0] || { count: 0, awb_list: [] };
  const awbList = Array.isArray(row.awb_list) ? row.awb_list : [];
  const awbCount = Number(row.count || 0);

  await db.query(
    `INSERT INTO ptl_ids (ptl_id, chute_id, station_id, awb_count, awb_list, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (ptl_id) DO UPDATE
       SET chute_id = EXCLUDED.chute_id,
           station_id = EXCLUDED.station_id,
           awb_count = EXCLUDED.awb_count,
           awb_list = EXCLUDED.awb_list,
           updated_at = NOW()`,
    [ptlRecordId, normalizedChuteId, normalizedStationId, awbCount, awbList]
  );

  return { awb_count: awbCount, awb_list: awbList };
};

const resolveDisplayValueForPtl = async (result, chuteId, scannerNode = null) => {
  const explicitDisplayValue = typeof result?.display_value === "string" ? result.display_value.trim() : "";
  if (explicitDisplayValue) {
    return explicitDisplayValue;
  }

  const explicitCount =
    result?.scan_count ??
    result?.count ??
    result?.awb_count ??
    result?.payload?.scan_count ??
    result?.payload?.count ??
    result?.payload?.awb_count ??
    null;

  if (chuteId) {
    try {
      const lookupPtlId = await resolvePtlPlanId(chuteId, scannerNode);
      const ptlResult = await db.query(
        "SELECT awb_count FROM ptl_ids WHERE ptl_id = $1 LIMIT 1",
        [lookupPtlId]
      );

      if (ptlResult.rows[0]?.awb_count != null) {
        const awbCount = Number(ptlResult.rows[0].awb_count || 0);
        return String(awbCount).padStart(6, " ");
      }
    } catch (error) {
      console.warn(`[PTL-DISPLAY] Could not resolve awb_count for chute ${chuteId}:`, error.message);
    }
  }

  return "1     ";
};

/**
 * Track scan history and determine light color for chute
 * ✅ DATABASE-DRIVEN: Color logic based on last global scan in database
 * ✅ LOGIC: GREEN on chute entry/return, alternate GREEN↔ORANGE for same chute
 * ✅ BCA LOGIC: Bag Closing Event - Blue LIGHT with BCA value at cutoff times
 */
const resolvePtlHistoryId = (chuteId, scannerNode = null) => {
  const trimmedChuteId = String(chuteId || "").trim();
  if (!trimmedChuteId) {
    return null;
  }

  if (scannerNode !== null && scannerNode !== undefined) {
    try {
      return String(chuteIdToNodeNumber(trimmedChuteId, scannerNode));
    } catch (resolverError) {
      console.warn(`[TRACK-CHUTE] Failed to resolve physical PTL ID for chute ${trimmedChuteId} using scannerNode=${scannerNode}: ${resolverError.message}`);
    }
  }

  return trimmedChuteId;
};

const trackChuteScans = async (wbn, chuteId, scannerNode = null) => {
  try {
    const ptlId = resolvePtlHistoryId(chuteId, scannerNode);
    // Get the awb_count from ptl_ids table for this PTL/Chute
    const lookupPtlId = await resolvePtlPlanId(chuteId, scannerNode);
    const ptlResult = await db.query(
      "SELECT awb_count, is_cutoff_triggered, cutoff_triggered_at, bca_state_entered_at FROM ptl_ids WHERE ptl_id = $1",
      [lookupPtlId]
    );

    console.log(`[TRACK-CHUTE] WBN=${wbn}, chuteId=${chuteId}, lookupPtlId=${lookupPtlId}, physicalPtlId=${ptlId}, scannerNode=${scannerNode}, ptlResult.rows=${JSON.stringify(ptlResult.rows)}`);
    
    const awbCount = Number(ptlResult.rows[0]?.awb_count || 1);
    const isAlreadyTriggered = ptlResult.rows[0]?.is_cutoff_triggered || false;
    const bcaStateEnteredAt = ptlResult.rows[0]?.bca_state_entered_at;
    
    console.log(`[TRACK-CHUTE] awbCount resolved to: ${awbCount}, is_cutoff_triggered: ${isAlreadyTriggered}`);

    // ====== BCA LOGIC START ======
    // Get PTL cutoff times from setup_sortplan
    const sortPlanResult = await db.query(
      "SELECT ptl_cutoff_time FROM setup_sortplan WHERE chute_id = $1 LIMIT 1",
      [chuteId]
    );
    
    const cutoffTimesString = sortPlanResult.rows[0]?.ptl_cutoff_time || null;
    const isInCutoffWindow = isCurrentTimeInCutoffWindow(cutoffTimesString);
    
    console.log(`[BCA] Chute ${chuteId}: cutoffTimes="${cutoffTimesString}", isInCutoffWindow=${isInCutoffWindow}`);
    
    const existingRecord = await db.query(
      "SELECT * FROM chute_scan_history WHERE ptl_id = $1 AND wbn = $2",
      [ptlId, wbn]
    );

    const isDuplicate = existingRecord.rows.length > 0;
    const isFreshScan = !isDuplicate;

    if (isDuplicate) {
      const record = existingRecord.rows[0];
      console.log(`[TRACK-CHUTE] Duplicate scan detected for WBN=${wbn} chute=${chuteId}. No hardware action will be taken.`);
      return {
        isFirstScan: false,
        isDuplicate: true,
        lightColor: record.light_color || "green",
        count: Number(record.scan_count || awbCount),
        display_value: String(record.scan_count || awbCount).padStart(6, " "),
        is_bca_event: false,
        bca_temporary_display: false,
        display_value_revert: null
      };
    }

    // ====== TRIGGER BCA IF CONDITIONS MET ======
    if (isInCutoffWindow && awbCount > 0 && !isAlreadyTriggered) {
      console.log(`[BCA] ✅ TRIGGERING BCA: Cutoff time matched, awbCount=${awbCount}, not yet triggered`);
      
      // Set BCA as triggered
      await db.query(
        `UPDATE ptl_ids 
         SET is_cutoff_triggered = TRUE, cutoff_triggered_at = NOW(), bca_state_entered_at = NOW()
         WHERE ptl_id = $1`,
        [chuteId]
      );
      
      console.log(`[BCA] ✅ BCA triggered for chute ${chuteId}`);
    }
    
    // ====== DETERMINE COLOR USING DATABASE STATE ======
    let lightColor = "green";

    const lastGlobalScan = await db.query(
      "SELECT chute_id, light_color FROM chute_scan_history ORDER BY scanned_at DESC LIMIT 1"
    );

    const lastChuteId = lastGlobalScan.rows[0]?.chute_id || null;
    const lastColor = lastGlobalScan.rows[0]?.light_color || null;

    console.log(`[COLOR-LOGIC] Last global scan: chuteId=${lastChuteId}, color=${lastColor}`);
    console.log(`[COLOR-LOGIC] Current scan: chuteId=${chuteId}`);

    if (lastChuteId === null) {
      // First ever scan
      lightColor = "green";
      console.log(`[COLOR-LOGIC] First ever scan → GREEN`);
    } else if (String(lastChuteId).trim() !== String(chuteId).trim()) {
      // Different chute - reset to GREEN
      lightColor = "green";
      console.log(`[COLOR-LOGIC] Chute changed (${lastChuteId} → ${chuteId}) → GREEN (reset)`);
    } else {
      // Same chute - alternate color
      lightColor = lastColor === "orange" ? "green" : "orange";
      console.log(`[COLOR-LOGIC] Same chute (${chuteId}) → Toggle ${lastColor} to ${lightColor}`);
    }
    
    let bcaState = {
      is_bca_event: false,
      bca_temporary_display: false,
      display_value: String(awbCount).padStart(6, ' ')
    };
    
    // Check if BCA should be active (triggered and not cleared)
    if (isAlreadyTriggered && awbCount > 0) {
      console.log(`[BCA] Chute ${chuteId} is in BCA state - already triggered`);
      
      // During BCA, all new scans show BLUE with BCA status
      lightColor = "blue";
      bcaState = {
        is_bca_event: true,
        bca_temporary_display: false,
        display_value: "BCA"
      };
      console.log(`[BCA] Status check during BCA: showing BLUE with BCA`);
    } else if (isInCutoffWindow && awbCount > 0 && !isAlreadyTriggered) {
      // Just triggered - show BLUE with BCA immediately
      lightColor = "blue";
      bcaState = {
        is_bca_event: true,
        bca_temporary_display: false,
        display_value: "BCA"
      };
      console.log(`[BCA] BCA just triggered: showing BLUE with BCA`);
    } else if (awbCount === 0) {
      // Bag is empty - always show green
      lightColor = "green";
      bcaState = {
        is_bca_event: false,
        bca_temporary_display: false,
        display_value: "0     "
      };
      console.log(`[BCA] Bag empty (awbCount=0): showing GREEN`);
    }
    
    // ====== UPDATE DATABASE ======
    // Record the scan in history for both new and repeat scans
    await db.query(
      `INSERT INTO chute_scan_history (chute_id, ptl_id, wbn, scan_count, light_color, is_first_scan, scanned_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (ptl_id, wbn) DO UPDATE SET
         chute_id = EXCLUDED.chute_id,
         scan_count = EXCLUDED.scan_count,
         light_color = EXCLUDED.light_color,
         scanned_at = NOW()`,
      [chuteId, ptlId, wbn, awbCount, lightColor, isFreshScan]
    );

    if (isFreshScan) {
      console.log(`[CHUTE SCAN] NEW WBN ${wbn} to chute ${chuteId}, Color: ${lightColor}, AWB Count: ${awbCount}`);
    }

    return {
      isFirstScan: isFreshScan,
      lightColor: lightColor,
      count: awbCount,
      display_value: bcaState.display_value,
      display_value_revert: bcaState.display_value_revert || null,
      ...bcaState
    };
  } catch (error) {
    console.error(`Error tracking chute scans for WBN ${wbn}:`, error.message);
    // Default to green if tracking fails
    return {
      isFirstScan: true,
      lightColor: "green",
      count: 1,
      is_bca_event: false,
      bca_temporary_display: false,
      display_value: "1     "
    };
  }
};

/**
 * Core orchestration logic for processing a scanned shipment.
 */
const handleScannedShipment = async (shipmentData) => {
  const wbn = shipmentData.wbn ? String(shipmentData.wbn).trim() : null;

  if (!wbn) {
    throw new Error("Invalid scan payload: WBN tracking number missing.");
  }

  if (isHvRejectedShipment(shipmentData)) {
    return await saveRejectionRecord(shipmentData, wbn, "HV", "REJECTED");
  }

  if (isAirRestrictedShipment(shipmentData)) {
    return await saveRejectionRecord(shipmentData, wbn, "AR", "REJECTED");
  }

  if (isNszRejectedShipment(shipmentData)) {
    return await saveRejectionRecord(shipmentData, wbn, "NSZ", "REJECTED");
  }

  if (!DELHIVERY_WBN_REGEX.test(wbn)) {
    const invalidPayload = {
      source: "invalid",
      scan: shipmentData,
      delhivery: {
        ...shipmentData,
        wbn,
        st: "UNSORTED",
        reason: "IBO",
        chute_id: null,
      },
      fetched_at: new Date().toISOString(),
      warning: "Invalid AWB format. Rejected as IBO.",
    };

    const invalidQuery = `
      INSERT INTO shipments (wbn, oid, cn, pin, cl, mot, st, rcn, chute_id, payload, sorted, sorted_at, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::text, $10::jsonb, (CASE WHEN $9::text IS NOT NULL THEN TRUE ELSE FALSE END), (CASE WHEN $9::text IS NOT NULL THEN NOW() ELSE NULL END), NOW())
      ON CONFLICT (wbn) DO UPDATE SET
        st = EXCLUDED.st,
        cn = EXCLUDED.cn,
        pin = EXCLUDED.pin,
        chute_id = EXCLUDED.chute_id,
        payload = EXCLUDED.payload,
        sorted = CASE WHEN EXCLUDED.chute_id IS NOT NULL THEN TRUE ELSE shipments.sorted END,
        sorted_at = CASE WHEN EXCLUDED.chute_id IS NOT NULL THEN NOW() ELSE shipments.sorted_at END,
        updated_at = NOW()
      RETURNING *;
    `;

    const invalidValues = [
      wbn,
      shipmentData.oid || `ORD-${wbn}`,
      shipmentData.cn || "General Hub",
      shipmentData.pin || "000000",
      shipmentData.cl || "Amazon",
      shipmentData.mot || "E",
      "UNSORTED",
      shipmentData.rcn || "General Hub",
      null,
      invalidPayload,
    ];

    const savedInvalid = await db.query(invalidQuery, invalidValues);
    const invalidResult = {
      ...(savedInvalid.rows[0] || {}),
      chute_id: null,
      reason: "IBO",
      st: "UNSORTED",
      payload: invalidPayload,
    };

    await upsertSoftDataRecord(invalidResult);

    return invalidResult;
  }

  try {
    const scannerNode = Number.isInteger(Number(shipmentData.sourceNode))
      ? Number(shipmentData.sourceNode)
      : null;

    // 1. Always check local cache database records first to optimize speed
    const localCheck = await db.query("SELECT * FROM shipments WHERE wbn = $1 LIMIT 1", [wbn]);

    if (localCheck.rows.length > 0) {
      const existingRecord = localCheck.rows[0];
      const liveParcelData = existingRecord.payload?.delhivery || existingRecord;
      const resolutionInput = {
        ...shipmentData,
        ...existingRecord,
        ...liveParcelData,
        cl: liveParcelData.cl || existingRecord.cl || shipmentData.cl || "Amazon",
        mot: liveParcelData.mot || existingRecord.mot || shipmentData.mot || "E",
        st: liveParcelData.st || existingRecord.st || shipmentData.st || "UD",
        cn: liveParcelData.cn || existingRecord.cn || shipmentData.cn || null,
        rcn: liveParcelData.rcn || existingRecord.rcn || shipmentData.rcn || null,
        ndc: liveParcelData.ndc || existingRecord.ndc || shipmentData.ndc || null,
        priority: shipmentData.priority || existingRecord.priority || liveParcelData.priority || null,
        volume: shipmentData.volume || existingRecord.volume || liveParcelData.volume || null,
        ndc_code: shipmentData.ndc_code || existingRecord.ndc_code || liveParcelData.ndc_code || null,
      };

      const resolvedChuteId = await resolveChuteIdFromConfig(resolutionInput);

      if (!resolvedChuteId) {
        console.warn(`[NO CHUTE CONFIG] WBN ${wbn} has no matching chute config. Rejecting as LMM.`);
        return await saveRejectionRecord({
          ...shipmentData,
          ...existingRecord,
          ...liveParcelData,
          ...resolutionInput,
        }, wbn, "LMM", "REJECTED");
      }

      const payload = existingRecord.payload && typeof existingRecord.payload === "object" ? existingRecord.payload : {};
      const needsRefresh =
        payload.source !== "global" ||
        !payload.delhivery ||
        payload.warning?.toLowerCase().includes("failed") ||
        payload.warning?.toLowerCase().includes("not registered");

      if (needsRefresh) {
        console.log(`[LOCAL CACHE HIT] Existing record is stale/fallback for WBN: ${wbn}; refreshing from Delhivery...`);
        const liveParcel = await fetchLiveDelhiveryParcel(wbn);

        if (liveParcel) {
          console.log(`[GLOBAL API SUCCESS] Refreshed live parcel data for WBN: ${wbn}`);
          if (isAirRestrictedShipment(liveParcel)) {
            console.warn(`[AIR RESTRICTED] WBN ${wbn} matches AR rule (ar=true, mot=e, zn not a/b). Rejecting as AR.`);
            return await saveRejectionRecord({
              ...shipmentData,
              ...existingRecord,
              ...payload.delhivery,
              ...liveParcel,
            }, wbn, "AR", "REJECTED");
          }

          if (isNszRejectedShipment(liveParcel)) {
            console.warn(`[NSZ REJECTION] WBN ${wbn} is UD with CN=NSZ. Rejecting as NSZ.`);
            return await saveRejectionRecord({
              ...shipmentData,
              ...existingRecord,
              ...payload.delhivery,
              ...liveParcel,
            }, wbn, "NSZ", "REJECTED");
          }

          if (isUnexpectedShipment(liveParcel)) {
            console.warn(`[UNEXPECTED PARCEL] WBN ${wbn} marked unexpected (expected=false). Rejecting as UNX.`);
            return await saveRejectionRecord({
              ...shipmentData,
              ...existingRecord,
              ...payload.delhivery,
              ...liveParcel,
            }, wbn, "UNX", "REJECTED");
          }
          let finalOid = liveParcel.oid;
          if (!finalOid || String(finalOid).trim() === "") {
            finalOid = shipmentData.oid && String(shipmentData.oid).trim() !== "" ? shipmentData.oid : `ORD-${wbn}`;
          }

          const payloadData = {
            source: "global",
            scan: shipmentData,
            delhivery: liveParcel,
            fetched_at: new Date().toISOString(),
          };

          const refreshedChuteId = await resolveChuteIdFromConfig({
            ...shipmentData,
            ...liveParcel,
            cl: liveParcel.cl || shipmentData.cl || "Amazon",
            mot: liveParcel.mot || shipmentData.mot || "E",
            st: liveParcel.st || shipmentData.st || "UD",
            rcn: liveParcel.rcn || shipmentData.rcn || null,
            cn: liveParcel.cn || shipmentData.cn || null,
            ndc: liveParcel.ndc || shipmentData.ndc || null,
          });

          if (!refreshedChuteId) {
            console.warn(`[NO CHUTE CONFIG] WBN ${wbn} has no matching chute config after refresh. Rejecting as LMM.`);
            return await saveRejectionRecord({
              ...shipmentData,
              ...existingRecord,
              ...payload.delhivery,
              ...liveParcel,
            }, wbn, "LMM", "REJECTED");
          }

          const refreshedQuery = `
            UPDATE shipments
            SET
              oid = $1,
              cn = $2,
              pin = $3,
              cl = $4,
              mot = $5,
              st = $6,
              rcn = $7,
              chute_id = $8::text,
              payload = $9::jsonb,
              sorted = TRUE,
              sorted_at = NOW(),
              updated_at = NOW()
            WHERE wbn = $10
            RETURNING *;
          `;

          const refreshedValues = [
            finalOid,
            liveParcel.cn || "General Hub",
            String(liveParcel.pin || "000000"),
            liveParcel.cl || "Amazon",
            liveParcel.mot || "E",
            liveParcel.st || "UD",
            liveParcel.rcn || "General Hub",
            refreshedChuteId,
            payloadData,
            wbn,
          ];

          const refreshedShipment = await db.query(refreshedQuery, refreshedValues);
          const refreshedRecord = refreshedShipment.rows[0] || existingRecord;
          await upsertSoftDataRecord(refreshedRecord);
          // Notify external wtagtest system of the chute assignment
          await notifyWTagTestOfChuteAssignment(refreshedChuteId, wbn);
          
          // Sync PTL active AWBs/count before determining display and light
          await syncPtlAwbListForChute(refreshedChuteId, scannerNode);
          
          // Track scan and determine light color
const scanTrack = await trackChuteScans(wbn, refreshedChuteId, scannerNode);

          if (!scanTrack.isDuplicate) {
            console.log(`[SHIPMENT-PROCESSING] PATH 1: Calling activatePtlAsync with refreshedChuteId="${refreshedChuteId}", displayValue="${scanTrack.display_value}", color="${scanTrack.lightColor}", scannerNode=${scannerNode}`);
            activatePtlAsync(refreshedChuteId, scanTrack.lightColor, scanTrack.count, scanTrack.display_value, scannerNode);
          }

          return {
            ...refreshedRecord,
            light_color: scanTrack.lightColor,
            scan_count: scanTrack.count,
            is_first_scan: scanTrack.isFirstScan,
            is_bca_event: scanTrack.is_bca_event || false,
            bca_temporary_display: scanTrack.bca_temporary_display || false,
            bca_revert_after_ms: scanTrack.bca_revert_after_ms || null,
          };
        }

        return await saveRejectionRecord({
          ...shipmentData,
          ...existingRecord,
          ...payload.delhivery,
        }, wbn, "DNF", "REJECTED");
      }

      const shouldStampSorted =
        existingRecord.chute_id !== resolvedChuteId ||
        existingRecord.sorted !== true ||
        !existingRecord.sorted_at;

      if (shouldStampSorted) {
        const updatedShipment = await db.query(
          `UPDATE shipments
           SET chute_id = $1,
               sorted = TRUE,
               sorted_at = NOW(),
               updated_at = NOW()
           WHERE wbn = $2
           RETURNING *;`,
          [resolvedChuteId, wbn]
        );

        const updatedRecord = updatedShipment.rows[0] || {
          ...existingRecord,
          chute_id: resolvedChuteId,
          sorted: true,
          sorted_at: new Date().toISOString(),
        };

        await upsertSoftDataRecord(updatedRecord);
        // Notify external wtagtest system of the chute assignment
        await notifyWTagTestOfChuteAssignment(resolvedChuteId, wbn);
        
        // Sync PTL active AWBs/count before determining display and light
        await syncPtlAwbListForChute(resolvedChuteId, scannerNode);
        
        // Track scan and determine light color
        const scanTrack = await trackChuteScans(wbn, resolvedChuteId, scannerNode);
        
        if (!scanTrack.isDuplicate) {
          console.log(`[SHIPMENT-PROCESSING] PATH 2: Calling activatePtlAsync with resolvedChuteId="${resolvedChuteId}", displayValue="${scanTrack.display_value}", color="${scanTrack.lightColor}", scannerNode=${scannerNode}`);
          activatePtlAsync(resolvedChuteId, scanTrack.lightColor, scanTrack.count, scanTrack.display_value, scannerNode);
        }
        
        return {
          ...updatedRecord,
          light_color: scanTrack.lightColor,
          scan_count: scanTrack.count,
          display_value: scanTrack.display_value,
          display_value_revert: scanTrack.display_value_revert || null,
          is_first_scan: scanTrack.isFirstScan,
          is_bca_event: scanTrack.is_bca_event || false,
          bca_temporary_display: scanTrack.bca_temporary_display || false,
          bca_revert_after_ms: scanTrack.bca_revert_after_ms || null,
        };
      }

      await upsertSoftDataRecord({ ...existingRecord, chute_id: resolvedChuteId });
      // Notify external wtagtest system of the chute assignment (already in DB, just confirming)
      await notifyWTagTestOfChuteAssignment(resolvedChuteId, wbn);
      
      // Sync PTL active AWBs/count before determining display and light
      await syncPtlAwbListForChute(resolvedChuteId, scannerNode);
      
      // Track scan and determine light color
      const scanTrack = await trackChuteScans(wbn, resolvedChuteId, scannerNode);
      
      if (!scanTrack.isDuplicate) {
        console.log(`[SHIPMENT-PROCESSING] PATH 3: Calling activatePtlAsync with resolvedChuteId="${resolvedChuteId}", displayValue="${scanTrack.display_value}", color="${scanTrack.lightColor}", scannerNode=${scannerNode}`);
        activatePtlAsync(resolvedChuteId, scanTrack.lightColor, scanTrack.count, scanTrack.display_value, scannerNode);
      }
      
      return {
        ...existingRecord,
        chute_id: resolvedChuteId,
        light_color: scanTrack.lightColor,
        scan_count: scanTrack.count,
        display_value: scanTrack.display_value,
        display_value_revert: scanTrack.display_value_revert || null,
        is_first_scan: scanTrack.isFirstScan,
        is_bca_event: scanTrack.is_bca_event || false,
        bca_temporary_display: scanTrack.bca_temporary_display || false,
        bca_revert_after_ms: scanTrack.bca_revert_after_ms || null,
      };
    }

    // 2. Local missing -> Query Live Delhivery API Network Gateway
    console.log(`[LOCAL CACHE MISS] Fetching WBN ${wbn} from global Delhivery API...`);

    let liveParcel = await fetchLiveDelhiveryParcel(wbn);
    if (liveParcel) {
      console.log(`[GLOBAL API SUCCESS] Successfully fetched parcel data for WBN: ${wbn}`);
    }

    if (liveParcel) {
      if (isAirRestrictedShipment(liveParcel)) {
        console.warn(`[AIR RESTRICTED] WBN ${wbn} matches AR rule (ar=true, mot=e, zn not a/b). Rejecting as AR.`);
        return await saveRejectionRecord(shipmentData, wbn, "AR", "REJECTED");
      }

      if (isNszRejectedShipment(liveParcel)) {
        console.warn(`[NSZ REJECTION] WBN ${wbn} is UD with CN=NSZ. Rejecting as NSZ.`);
        return await saveRejectionRecord(shipmentData, wbn, "NSZ", "REJECTED");
      }

      if (isUnexpectedShipment(liveParcel)) {
        console.warn(`[UNEXPECTED PARCEL] WBN ${wbn} marked unexpected (expected=false). Rejecting as UNX.`);
        return await saveRejectionRecord(shipmentData, wbn, "UNX", "REJECTED");
      }
      let finalOid = liveParcel.oid;
      if (!finalOid || String(finalOid).trim() === "") {
        finalOid = shipmentData.oid && String(shipmentData.oid).trim() !== "" ? shipmentData.oid : `ORD-${wbn}`;
      }

      const payloadData = {
        source: "global",
        scan: shipmentData,
        delhivery: liveParcel,
        fetched_at: new Date().toISOString(),
      };

      if (isNszRejectedShipment(liveParcel)) {
        console.warn(`[NSZ REJECTION] WBN ${wbn} is UD with CN=NSZ. Rejecting as NSZ.`);
        return await saveRejectionRecord({
          ...shipmentData,
          ...liveParcel,
        }, wbn, "NSZ", "REJECTED");
      }

      const resolvedChuteId = await resolveChuteIdFromConfig({
        ...shipmentData,
        cl: liveParcel.cl || shipmentData.cl || "Amazon",
        mot: liveParcel.mot || shipmentData.mot || "E",
        priority: shipmentData.priority || liveParcel.priority || null,
        volume: shipmentData.volume || liveParcel.volume || null,
        ndc_code: shipmentData.ndc_code || liveParcel.ndc_code || null,
        rcn: liveParcel.rcn,
        cn: liveParcel.cn
      });

      if (!resolvedChuteId) {
        console.warn(`[NO CHUTE CONFIG] WBN ${wbn} has no matching chute config. Rejecting as LMM.`);
        return await saveRejectionRecord({
          ...shipmentData,
          ...liveParcel,
        }, wbn, "LMM", "REJECTED");
      }

      const insertQuery = `
        INSERT INTO shipments (wbn, oid, cn, pin, cl, mot, st, rcn, chute_id, payload, sorted, sorted_at, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::text, $10::jsonb, (CASE WHEN $9::text IS NOT NULL THEN TRUE ELSE FALSE END), (CASE WHEN $9::text IS NOT NULL THEN NOW() ELSE NULL END), NOW())
        ON CONFLICT (wbn) DO UPDATE SET
          st = EXCLUDED.st,
          cn = EXCLUDED.cn,
          pin = EXCLUDED.pin,
          chute_id = EXCLUDED.chute_id,
          payload = EXCLUDED.payload,
          sorted = CASE WHEN EXCLUDED.chute_id IS NOT NULL THEN TRUE ELSE shipments.sorted END,
          sorted_at = CASE WHEN EXCLUDED.chute_id IS NOT NULL THEN NOW() ELSE shipments.sorted_at END,
          updated_at = NOW()
        RETURNING *;
      `;

      const values = [
        String(liveParcel.wbn || wbn),
        finalOid,
        liveParcel.cn || "General Hub",
        String(liveParcel.pin || "000000"),
        liveParcel.cl || "Amazon",
        liveParcel.mot || "E",
        liveParcel.st || "UD",
        liveParcel.rcn || "General Hub",
        resolvedChuteId,
        payloadData
      ];

      const savedShipment = await db.query(insertQuery, values);
      await upsertSoftDataRecord(savedShipment.rows[0]);
      // Notify external wtagtest system of the chute assignment (new shipment)
      await notifyWTagTestOfChuteAssignment(resolvedChuteId, wbn);
      
      // Sync PTL active AWBs/count before determining display and light
      await syncPtlAwbListForChute(resolvedChuteId, scannerNode);
      
      // Track scan and determine light color
      const scanTrack = await trackChuteScans(wbn, resolvedChuteId, scannerNode);
      
      if (!scanTrack.isDuplicate) {
        // ✅ Activate PTL with correct display value IMMEDIATELY
        console.log(`[SHIPMENT-PROCESSING] PATH 4 (NEW): Calling activatePtlAsync with resolvedChuteId="${resolvedChuteId}", displayValue="${scanTrack.display_value}", color="${scanTrack.lightColor}", scannerNode=${scannerNode}`);
        activatePtlAsync(resolvedChuteId, scanTrack.lightColor, scanTrack.count, scanTrack.display_value, scannerNode);
      }
      
      return {
        ...savedShipment.rows[0],
        light_color: scanTrack.lightColor,
        scan_count: scanTrack.count,
        display_value: scanTrack.display_value,
        display_value_revert: scanTrack.display_value_revert || null,
        is_first_scan: scanTrack.isFirstScan,
      };

    } else {
      console.warn(`[GLOBAL API NOT FOUND] WBN ${wbn} not registered. Marking as DNF rejection.`);
      return await saveRejectionRecord(shipmentData, wbn, "DNF", "REJECTED");
    }

  } catch (error) {
    console.error(`Error processing shipment workflow for WBN ${wbn}:`, error.message);
    throw error;
  }
};

module.exports = {
  handleScannedShipment,
  resolveChuteIdFromConfig,
  resolveDisplayValueForPtl,
  apiCache,
  trackChuteScans,
  syncPtlAwbListForChute,
  resolvePtlPlanId,
};