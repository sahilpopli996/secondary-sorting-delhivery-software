const pool = require("./src/config/db");

async function viewDatabases() {
  try {
    console.clear();
    
    console.log("\n?? ===========================================================================");
    console.log("             1. LOCAL FAST-PATH CACHE MASTER (preloaded_soft_data)             ");
    console.log("===========================================================================");
    const softRes = await pool.query("SELECT wbn, oid, st, cn, cl FROM preloaded_soft_data ORDER BY wbn ASC;");
    if (softRes.rowCount === 0) {
        console.log("?? Table is completely empty.");
    } else {
        console.table(softRes.rows);
    }

    console.log("\n?? ===========================================================================");
    console.log("             2. LIVE CONVEYOR BELT SORTING HISTORY (shipments)                ");
    console.log("===========================================================================");
    const shipRes = await pool.query("SELECT wbn, oid, cn, st, chute_id, created_at FROM shipments ORDER BY created_at DESC LIMIT 10;");
    if (shipRes.rowCount === 0) {
        console.log("?? No sorting history logged on the conveyor line yet.");
    } else {
        console.table(shipRes.rows);
    }

  } catch (err) {
    console.error("? Database Fetch Fault:", err.message);
  } finally {
    process.exit();
  }
}

viewDatabases();
