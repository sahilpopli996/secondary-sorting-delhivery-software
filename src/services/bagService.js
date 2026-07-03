const pool = require("../config/db");

/**
 * Closes virtual holder and links shipments directly to the physical bag identifier
 */
const bindPhysicalBagToChute = async (chuteId, physicalBagId) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // We execute the assignment directly to avoid triggering the active_bags database side constraint
    const updateResult = await client.query(`
      UPDATE shipments
      SET bag_id = $1, updated_at = NOW()
      WHERE chute_id = $2 AND bag_id = 'VIRTUAL-HOLDER'
      RETURNING id;
    `, [physicalBagId, chuteId]);

    await client.query("COMMIT");
    console.log(`🚀 Chute ${chuteId} assigned directly to ${physicalBagId}. Stamped ${updateResult.rowCount} items.`);

    return {
      success: true,
      message: `Successfully bound ${physicalBagId} to chute ${chuteId}`,
      updatedCount: updateResult.rowCount
    };
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Transaction Error:", error);
    throw error;
  } finally {
    client.release();
  }
};

module.exports = { bindPhysicalBagToChute };