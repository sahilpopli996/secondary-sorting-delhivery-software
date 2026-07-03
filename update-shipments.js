const pool = require("./src/config/db");

async function updateTable() {
  try {
    await pool.query(`
      ALTER TABLE shipments ADD COLUMN IF NOT EXISTS bag_id VARCHAR(100) DEFAULT NULL;
    `);
    console.log("✅ shipments table modified successfully with bag_id column!");
    process.exit(0);
  } catch (err) { 
    console.error(err);
    process.exit(1);
  }
}
updateTable();