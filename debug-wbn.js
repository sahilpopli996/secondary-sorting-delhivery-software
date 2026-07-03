const db = require("./src/config/db");

async function debugWbn() {
  try {
    const result = await db.query(
      "SELECT id, wbn, chute_id, payload, created_at FROM shipments WHERE wbn = $1 LIMIT 5",
      ["47073310689888"]
    );

    if (result.rows.length === 0) {
      console.log("\n❌ WBN 47073310689888 NOT FOUND in database\n");
    } else {
      console.log("\n✅ Found " + result.rows.length + " record(s):\n");
      result.rows.forEach((row, i) => {
        console.log("Record " + (i + 1) + ":");
        console.log("  ID: " + row.id);
        console.log("  WBN: " + row.wbn);
        console.log("  Chute: " + (row.chute_id || "NULL (no assignment)"));
        console.log("  Created: " + row.created_at);
        console.log("  Payload:");
        console.log(JSON.stringify(row.payload, null, 2));
        console.log("");
      });
    }
    process.exit(0);
  } catch (error) {
    console.error("Database error:", error.message);
    process.exit(1);
  }
}

debugWbn();
