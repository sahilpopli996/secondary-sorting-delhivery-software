const fs = require("fs");
const csv = require("fast-csv");
const db = require("../config/db");

const normalizeKey = (value) =>
  String(value || "")
    .replace(/\uFEFF/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const pickValue = (row, aliases, fallback = "ANY") => {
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

const ensurePtlPlanTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS setup_ptl_plan (
      id SERIAL PRIMARY KEY,
      station_id VARCHAR(100),
      chute_id VARCHAR(100),
      ptl_id VARCHAR(100),
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
};

exports.uploadPtlPlan = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: "No PTL configuration file uploaded." });
    }

    await ensurePtlPlanTable();

    const filepath = req.file.path;
    const originalFilename = req.file.originalname;
    const rulesToInsert = [];

    fs.createReadStream(filepath)
      .pipe(csv.parse({ headers: (headers) => headers.map((h) => normalizeKey(h)) }))
      .on("data", (row) => {
        const stationId = pickValue(row, ["station_id", "station", "stationname"]);
        const chuteId = pickValue(row, ["chute_id", "chuteid", "chute"]);
        const ptlId = pickValue(row, ["ptl_id", "ptlid"]);

        if (stationId && chuteId && ptlId) {
          rulesToInsert.push({
            station_id: stationId,
            chute_id: chuteId,
            ptl_id: ptlId,
          });
        }
      })
      .on("end", async () => {
        try {
          if (rulesToInsert.length === 0) {
            if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
            return res.status(400).json({ success: false, error: "No valid PTL resolution rules parsed from CSV." });
          }

          await db.query("BEGIN");

          const insertQuery = `
            INSERT INTO setup_ptl_plan (
              station_id,
              chute_id,
              ptl_id
            ) VALUES ($1, $2, $3);
          `;

          for (const rule of rulesToInsert) {
            await db.query(insertQuery, [
              rule.station_id,
              rule.chute_id,
              rule.ptl_id,
            ]);
          }

          await db.query("COMMIT");
          if (fs.existsSync(filepath)) fs.unlinkSync(filepath);

          return res.status(200).json({
            success: true,
            filename: originalFilename,
            rules_applied: rulesToInsert.length,
          });
        } catch (dbErr) {
          await db.query("ROLLBACK");
          if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
          console.error("Database transaction error during PTL CSV upload:", dbErr);
          return res.status(500).json({ success: false, error: "Database PTL mapping transaction failed." });
        }
      })
      .on("error", (parseErr) => {
        if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
        console.error("PTL CSV parse failure:", parseErr);
        return res.status(500).json({ success: false, error: "Failed to parse uploaded PTL CSV file." });
      });
  } catch (err) {
    console.error("Critical PTL configuration upload failure:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
};

exports.getPtlPlanProfiles = async (req, res) => {
  try {
    await ensurePtlPlanTable();
    // Return rows in the same shape the frontend expects (filename + rules_count)
    const result = await db.query(
      "SELECT station_id AS filename, COUNT(*) as rules_count, MAX(id) as last_entry_id FROM setup_ptl_plan GROUP BY station_id ORDER BY last_entry_id DESC;"
    );

    // defensive: ensure the frontend receives filename and rules_count
    const profiles = result.rows.map((r) => ({ filename: r.filename, rules_count: r.rules_count }));
    return res.status(200).json({ success: true, profiles });
  } catch (err) {
    console.error("PTL profiles registry fetch failed:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
};

exports.viewPtlPlanConfig = async (req, res) => {
  try {
    await ensurePtlPlanTable();
    const targetStationId = req.query.station_id || req.query.filename || req.query.ptl_id;

    if (!targetStationId) {
      return res.status(400).json({ success: false, error: "station_id parameter is missing." });
    }

    const queryResult = await db.query(
      `SELECT
         id,
         station_id,
         chute_id,
         ptl_id
       FROM setup_ptl_plan
       WHERE station_id = $1
       ORDER BY id ASC LIMIT 500;`,
      [targetStationId]
    );

    const formattedRows = queryResult.rows.map((row) => ({
      "Rule ID": row.id,
      "STATION_ID": row.station_id || "N/A",
      "CHUTE_ID": row.chute_id || "N/A",
      "PTL_ID": row.ptl_id || "N/A",
    }));

    return res.status(200).json({ success: true, data: formattedRows });
  } catch (error) {
    console.error("PTL matrix extraction engine failed:", error);
    return res.status(500).json({ success: false, error: "Could not read setup_ptl_plan records from database." });
  }
};
