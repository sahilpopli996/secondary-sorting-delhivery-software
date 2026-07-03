#!/usr/bin/env node

const db = require("./src/config/db");

async function runMigration() {
  console.log("Running migration: add-chute-scan-tracking...\n");

  const sql = `
    CREATE TABLE IF NOT EXISTS chute_scan_history (
      id SERIAL PRIMARY KEY,
      chute_id VARCHAR(10) NOT NULL,
      ptl_id VARCHAR(10) NOT NULL,
      station_id VARCHAR(50) NULL,
      wbn VARCHAR(50) NOT NULL,
      scan_count INTEGER NOT NULL DEFAULT 0,
      light_color VARCHAR(20) DEFAULT 'green',
      is_first_scan BOOLEAN DEFAULT TRUE,
      scanned_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(ptl_id, wbn)
    );

    CREATE TABLE IF NOT EXISTS chute_totals (
      chute_id VARCHAR(10) PRIMARY KEY,
      total_scans INTEGER DEFAULT 0,
      last_updated TIMESTAMP DEFAULT NOW()
    );

    ALTER TABLE chute_scan_history ADD COLUMN IF NOT EXISTS ptl_id VARCHAR(10);
    ALTER TABLE chute_scan_history ADD COLUMN IF NOT EXISTS station_id VARCHAR(50);
    UPDATE chute_scan_history SET ptl_id = chute_id WHERE ptl_id IS NULL;
    ALTER TABLE chute_scan_history ALTER COLUMN ptl_id SET NOT NULL;
    ALTER TABLE chute_scan_history DROP CONSTRAINT IF EXISTS chute_scan_history_chute_id_wbn_key;

    CREATE INDEX IF NOT EXISTS idx_chute_scan_history_chute_id ON chute_scan_history(chute_id);
    CREATE INDEX IF NOT EXISTS idx_chute_scan_history_ptl_id ON chute_scan_history(ptl_id);
    CREATE INDEX IF NOT EXISTS idx_chute_scan_history_wbn ON chute_scan_history(wbn);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_chute_scan_history_ptl_id_wbn ON chute_scan_history(ptl_id, wbn);
  `;

  try {
    const queries = sql.split(";").filter((q) => q.trim());

    for (const query of queries) {
      if (query.trim()) {
        console.log(`Executing: ${query.substring(0, 50)}...`);
        await db.query(query);
        console.log("✅ Done\n");
      }
    }

    console.log("✅ Migration completed successfully!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Migration failed:", error.message);
    process.exit(1);
  }
}

runMigration();
