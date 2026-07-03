const pool = require("./src/config/db");

async function checkTables() {
  try {
    console.log("?? FETCHING PRELOADED REFERENCE DATA (preloaded_soft_data):");
    const softData = await pool.query("SELECT * FROM preloaded_soft_data;");
    console.table(softData.rows);

    console.log("\n?? FETCHING LIVE SCANNED OPERATION LOGS (shipments):");
    const shipmentsData = await pool.query("SELECT wbn, oid, chute_id, created_at FROM shipments;");
    console.table(shipmentsData.rows);

  } catch (err) {
    console.error("? Error reading database:", err.message);
  } finally {
    process.exit();
  }
}

checkTables();
