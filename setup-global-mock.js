const pool = require("./src/config/db");

async function setupGlobalMock() {
  try {
    console.log("??? Building 'global_mock_cloud_api' table...");
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS global_mock_cloud_api (
        id SERIAL PRIMARY KEY,
        wbn VARCHAR(50) UNIQUE NOT NULL,
        oid VARCHAR(50),
        st VARCHAR(10) NOT NULL DEFAULT 'UD',
        cn VARCHAR(100),
        rcn VARCHAR(100),
        mot VARCHAR(20) DEFAULT 'S',
        cl VARCHAR(100)
      );
    `);
    
    console.log("?? Seeding global mock network data...");
    
    // Seed 3 different scenarios
    await pool.query(`
      INSERT INTO global_mock_cloud_api (wbn, oid, st, cn, rcn, mot, cl) VALUES 
      ('1222333444555', 'ORD-DELHI-CLOUD', 'UD', 'Delhi Hub', null, 'S', 'Flipkart'),
      ('5333444555666', 'ORD-SURAT-CLOUD', 'UD', 'Surat Sorting Facility', null, 'A', 'Myntra'),
      ('1999999999999', 'ORD-UNKNOWN-DEST', 'UD', 'Mumbai Hub', null, 'S', 'Snapdeal')
      ON CONFLICT (wbn) DO NOTHING;
    `);
    
    console.log("? Global network mock table ready for testing!");
  } catch (err) {
    console.error("? Failed setup:", err.message);
  } finally {
    process.exit();
  }
}

setupGlobalMock();
