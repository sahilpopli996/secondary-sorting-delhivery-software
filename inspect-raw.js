const pool = require("./src/config/db");

async function inspectRaw() {
  try {
    const res = await pool.query("SELECT * FROM shipments ORDER BY id DESC LIMIT 1;");
    if (res.rows.length === 0) {
      console.log("No shipments found in the database.");
    } else {
      console.log("\nRAW DATA FOR THE LATEST ROW IN POSTGRES:");
      console.log(JSON.stringify(res.rows[0], null, 2));
    }
    process.exit(0);
  } catch (err) {
    console.error("Error executing query:", err.message);
    process.exit(1);
  }
}

inspectRaw();