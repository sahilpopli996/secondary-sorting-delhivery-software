const { Pool } = require('pg');
const axios = require('axios');
const path = require('path');
require('dotenv').config();

const { resolveChuteIdFromConfig } = require('./src/services/shipmentService');

(async () => {
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const wbn = '1490836680977265';
  const stationId = '14';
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
    const apiResponse = await axios.get(apiUrl, {
      params,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(apiToken ? { Authorization: apiToken } : {}),
      },
      timeout: 10000,
    });

    const liveParcel = apiResponse.data?.result?.[0] || null;
    if (!liveParcel) {
      console.log(JSON.stringify({ found: false, wbn, message: 'No Delhivery parcel returned' }, null, 2));
      return;
    }

    const shipmentData = {
      st: liveParcel.st,
      cl: liveParcel.cl,
      mot: liveParcel.mot,
      cn: liveParcel.cn,
      city: liveParcel.city,
      adf_city: liveParcel.adf_city,
      ndc_code: liveParcel.ndc,
      ndc: liveParcel.ndc,
      rcn: liveParcel.rcn,
      rcity: liveParcel.rcity,
      mapped_ndc_code: liveParcel.mapped_ndc_code || null,
      target_hub: liveParcel.target_hub || null,
      status: liveParcel.st,
      receiver_city: liveParcel.rcity,
      mode: liveParcel.mot,
      client: liveParcel.cl,
    };

    const resolvedChuteId = await resolveChuteIdFromConfig(shipmentData);

    const ptlPlanRes = resolvedChuteId
      ? await pool.query(
          'SELECT id, station_id, chute_id, ptl_id FROM setup_ptl_plan WHERE station_id = $1 AND chute_id = $2 ORDER BY id DESC LIMIT 10',
          [stationId, resolvedChuteId]
        )
      : { rows: [] };
    const ptlId = ptlPlanRes.rows[0]?.ptl_id || null;

    const ptlIdsRes = ptlId
      ? await pool.query('SELECT ptl_id, chute_id, station_id, awb_count, awb_list, first_drop, destination FROM ptl_ids WHERE ptl_id = $1 LIMIT 1', [ptlId])
      : { rows: [] };

    console.log(JSON.stringify({
      wbn,
      liveParcel: {
        chute_id: liveParcel.chute_id,
        ndc: liveParcel.ndc,
        cl: liveParcel.cl,
        mot: liveParcel.mot,
        st: liveParcel.st,
        cn: liveParcel.cn,
        rcn: liveParcel.rcn,
      },
      stationId,
      resolvedChuteId,
      setup_ptl_plan_matches: ptlPlanRes.rows,
      resolved_ptl_id: ptlId,
      ptl_ids_match: ptlIdsRes.rows[0] || null,
    }, null, 2));
  } catch (err) {
    console.error(JSON.stringify({ error: err.message, responseData: err.response?.data || null, stack: err.stack }, null, 2));
  } finally {
    await pool.end();
  }
})();
