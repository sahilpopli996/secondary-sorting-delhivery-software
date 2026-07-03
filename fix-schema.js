const pool = require("./src/config/db");

async function repairSchema() {
  try {
    console.log("Connecting to PostgreSQL to normalize schema constraints...");

    // 1. Force drop any conflicting triggers intercepting bag_id modifications
    await pool.query(`DROP TRIGGER IF EXISTS trigger_sync_bag ON shipments;`);
    await pool.query(`DROP TRIGGER IF EXISTS trg_shipments_bag_id ON shipments;`);

    // 2. Ensure column exists and apply clean default attributes
    await pool.query(`
      ALTER TABLE shipments 
      ADD COLUMN IF NOT EXISTS bag_id VARCHAR(100) DEFAULT 'VIRTUAL-HOLDER';
    `);

    await pool.query(`
      ALTER TABLE shipments 
      ALTER COLUMN bag_id SET DEFAULT 'VIRTUAL-HOLDER';
    `);

    console.log("✅ PostgreSQL schema updated and trigger constraints sanitized cleanly!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Schema repair failure:", error.message);
    process.exit(1);
  }
}

repairSchema();