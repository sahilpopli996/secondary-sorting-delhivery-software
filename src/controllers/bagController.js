const bagService = require("../services/bagService");
const db = require("../config/db");

const handleBagCloseAndAttach = async (req, res) => {
  const { chute_id, physical_bag_id } = req.body;
  
  if (!chute_id || !physical_bag_id) {
    return res.status(400).json({ success: false, error: "Missing chute_id or physical_bag_id" });
  }

  try {
    // Bind physical bag to chute
    const result = await bagService.bindPhysicalBagToChute(chute_id, physical_bag_id);
    
    // ====== BCA RESET LOGIC ======
    // When bag is closed, reset BCA flags and set awb_count to 0
    console.log(`[BCA] Bag ${physical_bag_id} closed for chute ${chute_id} - Resetting BCA state`);
    
    await db.query(
      `UPDATE ptl_ids 
       SET is_cutoff_triggered = FALSE, 
           cutoff_triggered_at = NULL, 
           bca_state_entered_at = NULL,
           awb_count = 0,
           awb_list = NULL,
           updated_at = NOW()
       WHERE ptl_id = $1`,
      [chute_id]
    );

    await db.query(
      `DELETE FROM chute_scan_history WHERE chute_id = $1`,
      [chute_id]
    );
    
    console.log(`[BCA] ✅ BCA state reset for chute ${chute_id}: is_cutoff_triggered=FALSE, awb_count=0, chute_scan_history cleared`);
    
    return res.status(200).json(result);
  } catch (error) {
    console.error(`[BCA] ❌ Error resetting BCA state:`, error.message);
    return res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = { handleBagCloseAndAttach };