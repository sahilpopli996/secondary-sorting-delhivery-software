const pool = require("./src/config/db");

async function seedNewShipment() {
  try {
    const rawInput = "119201308795";
    const mockOid = "ORD-MOCK-7788";
    const mockCn = "Delhi Hub Sorting Center";
    const mockCl = "AMAZON_MARKETPLACE_LIVE";

    console.log(`?? Connecting to database to seed barcode: ${rawInput}...`);

    const checkExist = await pool.query(
      "SELECT * FROM global_mock_cloud_api WHERE wbn = $1", 
      [rawInput]
    );

    if (checkExist.rowCount > 0) {
      console.log(`\n?? Note: Barcode ${rawInput} already exists in global cloud database.`);
    } else {
      await pool.query(
        "INSERT INTO global_mock_cloud_api (wbn, oid, st, cn, cl) VALUES ($1, $2, $3, $4, $5)",
        [rawInput, mockOid, "UD", mockCn, mockCl]
      );
      console.log(`\n? SUCCESS: Barcode "${rawInput}" has been manually injected into the Global Cloud DB!`);
    }

  } catch (err) {
    console.error("?? Error seeding data:", err);
  } finally {
    await pool.end();
    process.exit(0);
  }
}

seedNewShipment();
