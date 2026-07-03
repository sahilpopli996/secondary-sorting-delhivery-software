const { Pool } = require('pg');
require('dotenv').config();

(async () => {
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const shipmentRef = '1164116877791';

  try {
    const shipmentRes = await pool.query(
      "SELECT id, wbn, chute_id, created_at FROM shipments WHERE id::text = $1 OR wbn::text = $1 LIMIT 1",
      [shipmentRef]
    );

    const shipment = shipmentRes.rows[0];
    if (!shipment) {
      console.log(JSON.stringify({ found: false, shipmentRef }, null, 2));
      return;
    }

    const planRes = await pool.query(
      "SELECT id, station_id, chute_id, ptl_id, created_at FROM setup_ptl_plan WHERE chute_id = $1 ORDER BY id DESC LIMIT 10",
      [shipment.chute_id]
    );

    const planRows = planRes.rows;
    const selectedPlan = planRows[0] || null;
    const resolvedPtlId = selectedPlan && selectedPlan.ptl_id ? String(selectedPlan.ptl_id).trim() : shipment.chute_id;

    const ptlRes = await pool.query(
      "SELECT ptl_id, chute_id, station_id, awb_count, awb_list, first_drop, destination FROM ptl_ids WHERE ptl_id = $1 LIMIT 1",
      [resolvedPtlId]
    );

    console.log(JSON.stringify({
      found: true,
      shipmentRef,
      shipment: {
        id: shipment.id,
        wbn: shipment.wbn,
        chute_id: shipment.chute_id,
        created_at: shipment.created_at,
      },
      setup_ptl_plan_matches: planRows,
      selected_plan: selectedPlan,
      resolved_ptl_id: resolvedPtlId,
      ptl_ids_match: ptlRes.rows[0] || null,
    }, null, 2));
  } catch (err) {
    console.error(err);
    process.exit(1);
  } finally {
    await pool.end();
  }
})();
