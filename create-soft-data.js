const pool = require("./src/config/db");

async function setupSoftDataTable() {
  try {
    console.log("??? Connecting to database to build preloaded_soft_data table...");
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS preloaded_soft_data (
        id SERIAL PRIMARY KEY,
        wbn VARCHAR(50) UNIQUE NOT NULL,
        oid VARCHAR(50),
        st VARCHAR(10) NOT NULL DEFAULT 'UD',
        cn VARCHAR(100),
        rcn VARCHAR(100),
        mot VARCHAR(20) DEFAULT 'S',
        cl VARCHAR(100),
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    
    console.log("? Table 'preloaded_soft_data' created or verified successfully!");

    console.log("?? Seeding 1 mock testing row...");
    await pool.query(`
      INSERT INTO preloaded_soft_data (wbn, oid, st, cn, rcn, mot, cl)
      VALUES ('5111000000001', 'ORD-MOCK-TEST-100', 'UD', 'Delhi Hub', null, 'S', 'Amazon')
      ON CONFLICT (wbn) DO NOTHING;
    `);
    
    console.log("? Seeding successfully applied!");

  } catch (err) {
    console.error("? Failed to create table structure:", err.message);
  } finally {
    process.exit();
  }
}

setupSoftDataTable();
