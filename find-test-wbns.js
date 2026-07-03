#!/usr/bin/env node

const db = require("./src/config/db");

async function getTestWBNs() {
  try {
    const result = await db.query(
      "SELECT DISTINCT wbn, chute_id FROM shipments WHERE chute_id = '0009' LIMIT 5"
    );
    return result.rows.map((r) => r.wbn);
  } catch (error) {
    console.error("Error:", error.message);
    return [];
  }
}

async function main() {
  console.log("Finding test WBNs...\n");
  const wbns = await getTestWBNs();

  if (wbns.length === 0) {
    console.log("No WBNs found for chute 0009. Using existing WBN:");
    console.log("1490836683483884");
  } else {
    console.log("✅ Found WBNs for chute 0009:");
    wbns.forEach((wbn, i) => console.log(`${i + 1}. ${wbn}`));
  }

  process.exit(0);
}

main();
