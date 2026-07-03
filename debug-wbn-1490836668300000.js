/**
 * Debug script to trace the issue with WBN 1490836668300000
 * Status: DNF REJECTED (should be SUCCESS)
 */

const pool = require("./src/config/db");

async function debugWbn() {
  const wbn = "1490836668300000";

  console.log("\n📋 DEBUGGING WBN:", wbn);
  console.log("═".repeat(80));

  try {
    // 1. Get the shipment record
    console.log("\n1️⃣  Fetching shipment record from database...");
    const shipmentResult = await pool.query(
      "SELECT * FROM shipments WHERE wbn = $1",
      [wbn]
    );

    if (shipmentResult.rows.length === 0) {
      console.log("   ❌ Shipment not found in database");
      return;
    }

    const shipment = shipmentResult.rows[0];
    console.log("   ✅ Found shipment:", {
      wbn: shipment.wbn,
      st: shipment.st,
      cn: shipment.cn,
      rcn: shipment.rcn,
      cl: shipment.cl,
      mot: shipment.mot,
      chute_id: shipment.chute_id,
      sorted: shipment.sorted,
      reason: shipment.reason,
    });

    // 2. Check payload structure
    console.log("\n2️⃣  Checking payload structure...");
    const payload = shipment.payload && typeof shipment.payload === "object" ? shipment.payload : {};
    console.log("   Payload source:", payload.source);
    console.log("   Payload warning:", payload.warning);
    
    const delhivery = payload.delhivery || {};
    console.log("   Delhivery data available:", !!delhivery);
    if (delhivery) {
      console.log("   Delhivery:", {
        wbn: delhivery.wbn,
        st: delhivery.st,
        cn: delhivery.cn,
        rcn: delhivery.rcn,
        cl: delhivery.cl,
        mot: delhivery.mot,
      });
    }

    // 3. Simulate NDC resolution
    console.log("\n3️⃣  Simulating NDC resolution logic...");
    const status = String(shipment.st || "UD").trim().toUpperCase();
    console.log("   Status (st):", status);

    const ndc = String(
      status === "UD"
        ? (shipment.cn || "")
        : (shipment.rcn || "")
    ).trim();
    console.log("   NDC value:", ndc || "(empty)");

    const normalizeText = (value) =>
      String(value ?? "")
        .normalize("NFKC")
        .replace(/\uFEFF/g, "")
        .replace(/[^a-z0-9]+/gi, "")
        .toLowerCase();

    const normalizedNdc = normalizeText(ndc);
    const normalizedGeneral = normalizeText("General Hub");
    console.log("   Normalized NDC:", normalizedNdc);
    console.log("   Is 'General Hub'?:", normalizedNdc === normalizedGeneral);

    if (!ndc || normalizedNdc === normalizedGeneral) {
      console.log("   ❌ NDC IS EMPTY OR 'General Hub' - THIS WILL CAUSE DNF REJECTION!");
      console.log("\n   🔧 FIX: Need to ensure shipment has proper cn or rcn value");
    }

    // 4. Check config matches
    console.log("\n4️⃣  Checking config matches...");
    const configResult = await pool.query(
      "SELECT id, ndc_code, mapped_ndc_code, mode, client, ptl_id FROM setup_sortplan ORDER BY id ASC"
    );
    
    const mode = String(shipment.mot || "E").trim();
    const client = String(shipment.cl || "Amazon").trim();
    
    console.log("   Mode:", mode);
    console.log("   Client:", client);
    console.log("   Total config rules:", configResult.rows.length);

    if (ndc && normalizedNdc !== normalizedGeneral) {
      const normalizedMode = normalizeText(mode);
      const normalizedClient = normalizeText(client);

      let matches = 0;
      configResult.rows.forEach((row) => {
        const rowNdc = normalizeText(row.ndc_code || row.mapped_ndc_code || "");
        const rowMapped = normalizeText(row.mapped_ndc_code || "");
        const rowMode = normalizeText(row.mode || "");
        const rowClient = normalizeText(row.client || "");

        const ndcMatches =
          rowNdc === normalizedNdc ||
          rowMapped === normalizedNdc ||
          rowNdc === "any" ||
          rowMapped === "any";

        const modeMatches = rowMode === normalizedMode || rowMode === "any" || rowMode === "";
        const clientMatches = rowClient === normalizedClient || rowClient === "any" || rowClient === "";

        if (ndcMatches && modeMatches && clientMatches) {
          matches++;
          console.log(`   ✅ Match #${matches}: NDC=${row.ndc_code}, Mode=${row.mode}, Client=${row.client} → PTL=${row.ptl_id}`);
        }
      });

      if (matches === 0) {
        console.log("   ❌ NO MATCHING CONFIG FOUND - THIS WILL CAUSE DNF REJECTION!");
      }
    }

    // 5. Check for any recent updates
    console.log("\n5️⃣  Recent updates...");
    console.log("   Created:", shipment.created_at);
    console.log("   Updated:", shipment.updated_at);

  } catch (error) {
    console.error("❌ Error:", error.message);
  } finally {
    process.exit(0);
  }
}

debugWbn();
