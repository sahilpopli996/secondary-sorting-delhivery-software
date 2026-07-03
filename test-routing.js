const db = require('./src/config/db');

// Test shipment - modify this to match your test data
const testShipment = {
  st: "UD", // Status
  cn: "Ludhiana_GillRoad_D (Punjab)", // City/NDC
  rcn: "Ludhiana_GillRoad_D (Punjab)", // Receiver city
  cl: "Amazon", // Client
  mot: "E", // Mode
};

const normalizeText = (value) =>
  String(value ?? "")
    .normalize("NFKC")
    .replace(/\uFEFF/g, "")
    .replace(/[^a-z0-9]+/gi, "")
    .toLowerCase();

(async () => {
  try {
    const status = String(testShipment.st || "UD").trim().toUpperCase();
    const client = String(testShipment.cl || "Amazon").trim();
    const mode = String(testShipment.mot || "E").trim();
    
    const ndc = String(
      status === "UD"
        ? (testShipment.cn || testShipment.city || "")
        : (testShipment.rcn || testShipment.receiver_city || "")
    ).trim();

    console.log('\n=== DIAGNOSTIC: Shipment Routing Test ===\n');
    console.log(`Status: ${status}`);
    console.log(`NDC: ${ndc}`);
    console.log(`Mode: ${mode}`);
    console.log(`Client: ${client}`);

    const allRules = await db.query(`
      SELECT id, ndc_code, mapped_ndc_code, mode, client, ptl_id 
      FROM setup_sortplan 
      ORDER BY id ASC;
    `);

    const normalizedInputNdc = normalizeText(ndc);
    const normalizedMode = normalizeText(mode);
    const normalizedClient = normalizeText(client);

    console.log(`\nNormalized NDC: ${normalizedInputNdc}`);
    console.log(`Normalized Mode: ${normalizedMode}`);
    console.log(`Normalized Client: ${normalizedClient}`);

    const matches = [];
    allRules.rows.forEach(row => {
      const rowNdc = normalizeText(row.ndc_code || row.mapped_ndc_code || "");
      const rowMode = normalizeText(row.mode || "");
      const rowClient = normalizeText(row.client || "");

      const ndcMatches =
        rowNdc === normalizedInputNdc ||
        rowNdc === "any";

      const modeMatches = rowMode === normalizedMode || rowMode === "any" || rowMode === "";
      const clientMatches = rowClient === normalizedClient || rowClient === "any" || rowClient === "";

      if (ndcMatches && modeMatches && clientMatches) {
        const score =
          (rowNdc === normalizedInputNdc ? 4 : 0) +
          (rowMode === normalizedMode ? 2 : 0) +
          (rowClient === normalizedClient ? 1 : 0);

        matches.push({
          id: row.id,
          ndc_code: row.ndc_code,
          mode: row.mode,
          client: row.client,
          ptl_id: row.ptl_id,
          score
        });
      }
    });

    matches.sort((a, b) => b.score - a.score);

    console.log(`\n=== MATCHING RULES (${matches.length} found) ===\n`);
    matches.forEach((m, idx) => {
      console.log(`[${idx + 1}] Score: ${m.score} | PTL: ${m.ptl_id}`);
      console.log(`    NDC: ${m.ndc_code} | Mode: ${m.mode} | Client: ${m.client}`);
    });

    if (matches.length > 0) {
      const bestMatch = matches[0];
      console.log(`\n✅ BEST MATCH: PTL ${bestMatch.ptl_id} (Score: ${bestMatch.score})`);
      
      if (matches.length > 1) {
        const allTopScores = matches.filter(m => m.score === bestMatch.score);
        if (allTopScores.length > 1) {
          console.log(`\n⚠️  WARNING: ${allTopScores.length} rules have the SAME SCORE!`);
          console.log('   This could cause unpredictable behavior!');
          console.log('   PTLs with same score:', allTopScores.map(m => m.ptl_id).join(', '));
        }
      }
    }

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
