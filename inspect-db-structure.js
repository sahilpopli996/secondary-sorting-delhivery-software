/**
 * List all tables and check shipment structure
 */

const pool = require("./src/config/db");

async function inspectDatabase() {
  console.log("\n📋 DATABASE INSPECTION");
  console.log("═".repeat(80));

  try {
    // List all tables
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);

    console.log("\n✅ Available tables:");
    tablesResult.rows.forEach(row => {
      console.log(`   - ${row.table_name}`);
    });

    // Check shipments table structure
    console.log("\n📋 Shipments table columns:");
    const columnsResult = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'shipments' 
      ORDER BY ordinal_position
    `);

    columnsResult.rows.forEach(row => {
      console.log(`   - ${row.column_name}: ${row.data_type}`);
    });

    // Check sample shipment data to understand schema
    console.log("\n📋 Sample shipment records (last 3):");
    const sampleResult = await pool.query(
      `SELECT wbn, st, cn, rcn, reason, chute_id, sorted 
       FROM shipments 
       ORDER BY created_at DESC 
       LIMIT 3`
    );

    if (sampleResult.rows.length > 0) {
      console.log("\n   Sample records:");
      sampleResult.rows.forEach((row, idx) => {
        console.log(`   [${idx + 1}] WBN: ${row.wbn}, Status: ${row.st}, Reason: ${row.reason}, Chute: ${row.chute_id}, Sorted: ${row.sorted}`);
      });
    }

    // Check if the WBN exists anywhere
    console.log("\n📋 Searching for WBN 1490836668300000 in shipments...");
    const searchResult = await pool.query(
      `SELECT wbn, st, cn, rcn, reason, chute_id, sorted, payload 
       FROM shipments 
       WHERE wbn = $1 OR wbn LIKE $2`,
      ["1490836668300000", "%1490836668300000%"]
    );

    if (searchResult.rows.length > 0) {
      console.log(`   ✅ Found ${searchResult.rows.length} record(s):`);
      searchResult.rows.forEach(row => {
        console.log(`
   WBN: ${row.wbn}
   Status: ${row.st}
   CN: ${row.cn}
   RCN: ${row.rcn}
   Reason: ${row.reason}
   Chute: ${row.chute_id}
   Sorted: ${row.sorted}
        `);
      });
    } else {
      console.log("   ❌ WBN not found in database");
    }

  } catch (error) {
    console.error("❌ Error:", error.message);
  } finally {
    process.exit(0);
  }
}

inspectDatabase();
