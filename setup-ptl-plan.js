const pool = require("./src/config/db");

async function setupPtlPlan() {
  try {
    console.log("⏳ Creating setup_ptl_plan table...");

    await pool.query(`
      DROP TABLE IF EXISTS setup_ptl_plan;

      CREATE TABLE setup_ptl_plan (
        id SERIAL PRIMARY KEY,
        station_id VARCHAR(100),
        chute_id VARCHAR(100),
        ptl_id VARCHAR(100),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    console.log("✅ Table 'setup_ptl_plan' created successfully!");
    process.exit(0);
  } catch (err) {
    console.error("❌ Setup Failed:", err.message);
    process.exit(1);
  }
}

setupPtlPlan();
