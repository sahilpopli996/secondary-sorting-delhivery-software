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

  const wbn = '1490837092436473';
  const stationId = '14';

  try {
    const shipmentRes = await pool.query(
      'SELECT id, wbn, chute_id, payload, created_at FROM shipments WHERE wbn = $1 LIMIT 1',
      [wbn]
    );
    const shipment = shipmentRes.rows[0] || null;
    if (!shipment) {
      console.log(JSON.stringify({ found: false, wbn }, null, 2));
      return;
    }

    const chuteId = shipment.chute_id;

    const sortplanRes = await pool.query(
      'SELECT id, filename, ndc_code, mapped_ndc_code, mode, client, chute_id FROM setup_sortplan WHERE chute_id = $1 ORDER BY id DESC LIMIT 10',
      [chuteId]
    );

    const ptlPlanRes = await pool.query(
      'SELECT id, station_id, chute_id, ptl_id FROM setup_ptl_plan WHERE station_id = $1 AND chute_id = $2 ORDER BY id DESC LIMIT 10',
      [stationId, chuteId]
    );

    const ptlId = ptlPlanRes.rows[0]?.ptl_id || null;

    const ptlIdsRes = ptlId
      ? await pool.query('SELECT ptl_id, chute_id, station_id, awb_count, awb_list, first_drop, destination FROM ptl_ids WHERE ptl_id = $1 LIMIT 1', [ptlId])
      : { rows: [] };

    console.log(JSON.stringify({
      wbn,
      shipment,
      chuteId,
      stationId,
      setup_sortplan_matches: sortplanRes.rows,
      setup_ptl_plan_matches: ptlPlanRes.rows,
      resolved_ptl_id: ptlId,
      ptl_ids_match: ptlIdsRes.rows[0] || null,
    }, null, 2));
  } catch (err) {
    console.error(JSON.stringify({ error: err.message, stack: err.stack }, null, 2));
  } finally {
    await pool.end();
  }
})();
