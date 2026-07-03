const { Pool } = require('pg');
const axios = require('axios');
require('dotenv').config();

(async () => {
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const wbn = '1490837110076602';
  const apiBaseUrl = process.env.DELHIVERY_API_URL || 'https://hq.delhivery.com/api/p/search';
  let apiUrl = apiBaseUrl;
  let params = { wbns: wbn };
  let apiToken = process.env.DELHIVERY_TOKEN || '';
  if (apiToken && !apiToken.startsWith('Bearer ') && apiToken.trim() !== '') {
    apiToken = `Bearer ${apiToken}`;
  }

  if (apiBaseUrl.includes('{wbn}')) {
    apiUrl = apiBaseUrl.replace('{wbn}', encodeURIComponent(wbn));
    params = null;
  } else if (!apiBaseUrl.includes('/api/p/search')) {
    apiUrl = apiBaseUrl.replace(/\/+$/, '') + `/${encodeURIComponent(wbn)}`;
    params = null;
  }

  try {
    const shipmentRes = await pool.query(
      'SELECT id, wbn, chute_id, payload, created_at FROM shipments WHERE wbn = $1 LIMIT 1',
      [wbn]
    );
    const shipment = shipmentRes.rows[0] || null;
    if (!shipment) {
      console.log(JSON.stringify({ found: false, message: 'Shipment not found in shipments table', wbn }, null, 2));
      return;
    }

    const payload = shipment.payload && typeof shipment.payload === 'object' ? shipment.payload : {};
    const delhiveryPayload = payload.delhivery && typeof payload.delhivery === 'object' ? payload.delhivery : null;

    let liveParcel = null;
    let apiError = null;
    if (apiToken) {
      try {
        const apiRes = await axios.get(apiUrl, {
          params,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: apiToken,
          },
          timeout: 10000,
        });
        if (apiRes.data && apiRes.data.status === 1 && Array.isArray(apiRes.data.result) && apiRes.data.result.length > 0) {
          liveParcel = apiRes.data.result[0];
        } else {
          apiError = { status: apiRes.data?.status, message: 'Invalid API response or no result' };
        }
      } catch (err) {
        apiError = { message: err.message, status: err.response?.status, data: err.response?.data };
      }
    } else {
      apiError = { message: 'Missing DELHIVERY_TOKEN' };
    }

    const chuteId = delhiveryPayload?.chute_id || liveParcel?.chute_id || shipment.chute_id || null;
    const sortplanRes = chuteId
      ? await pool.query('SELECT id, filename, ndc_code, mapped_ndc_code, mode, client, chute_id FROM setup_sortplan WHERE chute_id = $1 ORDER BY id DESC LIMIT 5', [chuteId])
      : { rows: [] };
    const setupSortplanMatch = sortplanRes.rows;

    const ptlPlanRes = chuteId
      ? await pool.query('SELECT id, station_id, chute_id, ptl_id FROM setup_ptl_plan WHERE chute_id = $1 ORDER BY id DESC LIMIT 5', [chuteId])
      : { rows: [] };
    const setupPtlPlanMatch = ptlPlanRes.rows;
    const resolvedPtlId = setupPtlPlanMatch.length > 0 ? setupPtlPlanMatch[0].ptl_id : null;

    const ptlIdsRes = resolvedPtlId
      ? await pool.query('SELECT ptl_id, chute_id, station_id, awb_count, awb_list, first_drop, destination FROM ptl_ids WHERE ptl_id = $1 LIMIT 1', [resolvedPtlId])
      : { rows: [] };
    const ptlIdsMatch = ptlIdsRes.rows[0] || null;

    console.log(JSON.stringify({
      found: true,
      wbn,
      shipment: {
        id: shipment.id,
        chute_id: shipment.chute_id,
        created_at: shipment.created_at,
      },
      payload_source: payload.source || null,
      payload_chute_id: delhiveryPayload?.chute_id || null,
      liveParcel: liveParcel || null,
      apiError,
      chute_id: chuteId,
      setup_sortplan_matches: setupSortplanMatch,
      setup_ptl_plan_matches: setupPtlPlanMatch,
      resolved_ptl_id: resolvedPtlId,
      ptl_ids_match: ptlIdsMatch,
    }, null, 2));
  } catch (err) {
    console.error(JSON.stringify({ error: err.message || String(err), stack: err.stack }, null, 2));
  } finally {
    await pool.end();
  }
})();
