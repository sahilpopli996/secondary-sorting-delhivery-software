/**
 * Add sample chute configuration rule for testing
 * This helps verify the fix is working
 */

const pool = require('./src/config/db');

async function addSampleRule() {
  try {
    console.log('\n📋 Adding sample chute configuration rule...\n');

    // Check existing rules
    const countResult = await pool.query('SELECT COUNT(*) as count FROM setup_sortplan');
    console.log(`Current rules in setup_sortplan: ${countResult.rows[0].count}`);

    // Add a sample rule for the test WBN
    const insertResult = await pool.query(`
      INSERT INTO setup_sortplan (ndc_code, mapped_ndc_code, mode, client, ptl_id)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `, [
      'Sawantwadi_Khaskilwada1_D (Maharashtra)',  // NDC code
      null,                                        // mapped NDC
      'S',                                        // mode (Surface)
      'FTPL SURFACE',                            // client
      '0001'                                      // PTL ID (chute)
    ]);

    console.log('\n✅ Sample rule added:');
    console.log(insertResult.rows[0]);

    // Verify it was added
    const verifyResult = await pool.query('SELECT COUNT(*) as count FROM setup_sortplan');
    console.log(`\n✅ New total rules: ${verifyResult.rows[0].count}`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

addSampleRule();
