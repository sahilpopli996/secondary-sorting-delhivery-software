const fs = require("fs");
const csv = require("fast-csv");
const db = require("../config/db");

// Enhanced normalization helper to clean strings
const normalizeKey = (value) =>
  String(value || "")
    .replace(/\uFEFF/g, "") // Strip BOM characters safely
    .trim()                 // Strip trailing and leading whitespace
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const pickValue = (row, aliases, fallback = "ANY") => {
  // Now row keys are already normalized by fast-csv header transformations below
  for (const alias of aliases) {
    const normalizedAlias = normalizeKey(alias);
    if (Object.prototype.hasOwnProperty.call(row, normalizedAlias)) {
      const value = row[normalizedAlias];
      if (value !== undefined && value !== null && String(value).trim() !== "") {
        return String(value).trim();
      }
    }
  }
  return fallback;
};

exports.uploadSortPlan = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: "No configuration file uploaded." });
    }

    const filepath = req.file.path;
    const originalFilename = req.file.originalname;
    const rulesToInsert = [];

    fs.createReadStream(filepath)
      .pipe(csv.parse({ 
        headers: (headers) => headers.map(h => normalizeKey(h)) // ⚡ FIX: Normalize headers instantly at parse phase
      }))
      .on("data", (row) => {
        // Safe object extractions matching clean key strings
        const ndc = pickValue(row, ["ndc_code", "ndc", "source_ndc"]);
        const mapped = pickValue(row, ["mapped_ndc_code", "mapped_ndc", "target_hub"]);
        const logisticsMode = pickValue(row, ["mode", "logistics_mode"]);
        const priority = pickValue(row, ["priority", "priority_level", "prioritylevel", "priorityclass", "priority_score", "priorityrank"]);
        const volume = pickValue(row, ["volume", "vol", "quantity", "qty", "volume_qty", "volumecapacity", "volume_capacity"]);
        const client = pickValue(row, ["client", "client_name", "clientname", "customer", "customer_name", "customername", "account", "account_name"]);
        const bagType = pickValue(row, ["bag_type", "bagtype"]);
        const bagIdentifier = pickValue(row, ["bag_identifier", "bagidentifier"]);
        const chuteId = pickValue(row, ["chute_id", "ptl_id", "ptlid"]);
        const ptlCutoffTime = pickValue(row, ["ptl_cutoff_time", "ptlcutofftime", "ptl_cutoff", "ptlcutoff"]);

        if (ndc && mapped) {
          rulesToInsert.push({
            filename: originalFilename,
            ndc_code: ndc,
            mapped_ndc_code: mapped,
            mode: logisticsMode,
            priority,
            volume,
            client,
            bag_type: bagType,
            bag_identifier: bagIdentifier,
            chute_id: chuteId,
            ptl_cutoff_time: ptlCutoffTime
          });
        }
      })
      .on("end", async () => {
        try {
          if (rulesToInsert.length === 0) {
            if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
            return res.status(400).json({ success: false, error: "No valid routing rules parsed from CSV." });
          }

          await db.query("BEGIN");

          const insertQuery = `
            INSERT INTO setup_sortplan (
              filename,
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
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);
          `;

          for (const rule of rulesToInsert) {
            await db.query(insertQuery, [
              rule.filename,
              rule.ndc_code,
              rule.mapped_ndc_code,
              rule.mode,
              rule.priority,
              rule.volume,
              rule.client,
              rule.bag_type,
              rule.bag_identifier,
              rule.chute_id,
              rule.ptl_cutoff_time
            ]);
          }

          await db.query("COMMIT");
          if (fs.existsSync(filepath)) fs.unlinkSync(filepath);

          return res.status(200).json({
            success: true,
            filename: originalFilename,
            rules_applied: rulesToInsert.length
          });
        } catch (dbErr) {
          await db.query("ROLLBACK");
          if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
          console.error("Database transaction error during CSV dump:", dbErr);
          return res.status(500).json({ success: false, error: "Database mapping transaction failed." });
        }
      })
      .on("error", (parseErr) => {
        if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
        console.error("CSV parse failure:", parseErr);
        return res.status(500).json({ success: false, error: "Failed to parse uploaded CSV file." });
      });
  } catch (err) {
    console.error("Critical server configuration upload failure:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
};