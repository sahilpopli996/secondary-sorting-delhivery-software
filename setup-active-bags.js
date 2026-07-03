const pool = require("./src/config/db");

async function setupActiveBags() {
  try {
    await pool.query(`
      DROP TABLE IF EXISTS active_bags CASCADE;
      CREATE TABLE active_bags (
          id SERIAL PRIMARY KEY,
          chute_id VARCHAR(50) NOT NULL UNIQUE, 
          bag_id VARCHAR(100) NOT NULL,         
          status VARCHAR(20) DEFAULT 'OPEN',   
          created_at TIMESTAMP DEFAULT NOW(),
          closed_at TIMESTAMP
      );
    `);
    console.log("✅ Database initialized with 'active_bags' state engine tracking!");
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}
setupActiveBags();