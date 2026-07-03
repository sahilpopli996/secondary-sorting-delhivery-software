const pool = require("./src/config/db");

async function setupSortPlan() {
  try {
    console.log("⏳ Dropping old table if exists and creating fresh sort_plans table...");
    
    // 1. Create the sort_plans table matching Delhivery specifications
    await pool.query(`
      DROP TABLE IF EXISTS sort_plans CASCADE;
      
      CREATE TABLE sort_plans (
          id SERIAL PRIMARY KEY,
          device_id VARCHAR(50) NOT NULL,
          ndc VARCHAR(255) NOT NULL,
          client VARCHAR(100) NOT NULL,
          mot VARCHAR(50) NOT NULL,
          destination_full_name VARCHAR(255),
          bag_type VARCHAR(50)
      );
    `);
    console.log("✅ Table 'sort_plans' created successfully!");

    // 2. Insert sample warehouse configurations (mixture of explicit and ANY rules)
    console.log("⏳ Seeding warehouse matrix rules...");
    const seedQuery = `
      INSERT INTO sort_plans (device_id, ndc, client, mot, destination_full_name, bag_type)
      VALUES ($1, $2, $3, $4, $5, $6);
    `;

    const rules = [
      // Explicit priority boxes for Forward Cargo (st = UD)
      ["PTL-0112", "Delhi", "Amazon", "S", "Samalkha_DC (Delhi)", "Pure"],
      ["PTL-0113", "Mumbai", "Amazon", "A", "Mumbai_Hub (Maharashtra)", "Pure"],
      
      // Return Cargo explicit boxes (st = RT or PU)
      ["PTL-RET-99", "Surat", "Meesho", "E", "Surat_Main_Brpc (Gujarat)", "Pure"],
      
      // Wildcard Catch-All Fallbacks using ANY keyword
      ["PTL-DELHI-ANY", "Delhi", "ANY", "ANY", "Delhi_Mixed_Zone", "Mixed"],
      ["PTL-MUMBAI-ANY", "Mumbai", "ANY", "ANY", "Mumbai_General_Zone", "Mixed"],
      ["PTL-SURAT-ANY", "Surat", "ANY", "ANY", "Gujarat_Return_Consolidation", "Mixed"]
    ];

    for (const rule of rules) {
      await pool.query(seedQuery, rule);
    }

    console.log("✅ Seed complete! Sort plan matrix is populated.");
    process.exit(0);
  } catch (err) {
    console.error("❌ Setup Failed:", err.message);
    process.exit(1);
  }
}

setupSortPlan();