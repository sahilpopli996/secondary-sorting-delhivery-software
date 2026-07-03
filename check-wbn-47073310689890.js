const db = require("./src/config/db");

async function checkWbn() {
  try {
    // First check if it exists in database
    const dbResult = await db.query(
      "SELECT id, wbn, chute_id, payload, created_at FROM shipments WHERE wbn = $1 LIMIT 5",
      ["47073310689890"]
    );

    if (dbResult.rows.length > 0) {
      console.log("\n✅ Found in database:\n");
      dbResult.rows.forEach((row, i) => {
        console.log("Record " + (i + 1) + ":");
        console.log("  ID: " + row.id);
        console.log("  WBN: " + row.wbn);
        console.log("  Chute: " + (row.chute_id || "NULL"));
        console.log("  Created: " + row.created_at);
        console.log("  Full Payload:");
        console.log(JSON.stringify(row.payload, null, 2));
      });
    } else {
      console.log("\n❌ NOT in database - will try API call\n");
      
      // Try to fetch from Delhivery API directly
      const axios = require("axios");
      const token = process.env.DELHIVERY_TOKEN || "";
      
      const config = {
        params: { wbn: "47073310689890" },
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        timeout: 10000,
      };
      
      if (token && token.trim() !== "") {
        config.headers.Authorization = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
      }
      
      try {
        const apiUrl = process.env.DELHIVERY_API_URL || "https://hq.delhivery.com/api/p/search";
        const apiResponse = await axios.get(apiUrl, config);
        
        console.log("✅ Delhivery API Response:");
        console.log(JSON.stringify(apiResponse.data, null, 2));
        
        if (apiResponse.data && apiResponse.data.result && apiResponse.data.result.length > 0) {
          console.log("\n✅ Found in Delhivery API:");
          console.log(JSON.stringify(apiResponse.data.result[0], null, 2));
        }
      } catch (apiErr) {
        console.error("❌ API Error:", apiErr.message);
        console.error("Response:", apiErr.response?.data);
      }
    }
    
    process.exit(0);
  } catch (error) {
    console.error("Database error:", error.message);
    process.exit(1);
  }
}

checkWbn();
