const pool = require("./src/config/db");

async function inject() {
  try {
    await pool.query(`
      INSERT INTO global_mock_cloud_api (wbn, oid, st, cn, rcn, mot, cl) 
      VALUES ('119201315891', 'ORD-PHYSICAL-SCAN-1', 'UD', 'Surat Facility', null, 'S', 'Myntra') 
      ON CONFLICT (wbn) DO NOTHING;
    `);
    console.log("?? Successfully injected barcode 119201315891 into the Global Cloud Table!");
  } catch (err) {
    console.error("? Injection failed:", err.message);
  } finally {
    process.exit();
  }
}

inject();
