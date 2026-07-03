const db = require('./src/config/db');

(async () => {
  try {
    const payload = {
      ar: false,
      cl: 'Delhivery',
      cn: 'Gurgaon_Sector41_D (Haryana)',
      pt: 'Pre-paid',
      sl: 'Gurgaon_Sector41_D (Haryana)',
      ss: 'Delivered',
      st: 'DL',
      zn: 'A',
      cwh: null,
      mot: 'S',
      ndc: 'ramada hotel, Gurgaon_Sector41_D (Haryana), 122003',
      oid: '1',
      pdd: '2026-05-22T23:59:59',
      pdt: 'B2C',
      pin: 122003,
      pri: false,
      rcn: 'Gurgaon_Pathradi_R (Haryana)',
      wbn: '119201308795',
      city: 'Gurgaon',
      rpdd: null,
      rpin: 123413,
      xray: false,
      rcity: 'Bilaspur-HR',
      rcnid: 'INHRBELZ',
      xraycs: true,
      adf_loc: 'ramada hotel',
      adf_pin: '122003',
      offload: false,
      adf_city: 'gurgaon',
      adf_rloc: '',
      adf_rpin: '',
      chute_id: null,
      adf_rcity: '',
      incoming_trip: false
    };

    await db.query(
      `INSERT INTO shipments (wbn, oid, cn, pin, cl, mot, st, rcn, chute_id, payload, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
       ON CONFLICT (wbn) DO UPDATE SET
         oid = EXCLUDED.oid,
         cn = EXCLUDED.cn,
         pin = EXCLUDED.pin,
         cl = EXCLUDED.cl,
         mot = EXCLUDED.mot,
         st = EXCLUDED.st,
         rcn = EXCLUDED.rcn,
         chute_id = EXCLUDED.chute_id,
         payload = EXCLUDED.payload,
         updated_at = NOW()`,
      [payload.wbn, payload.oid, payload.cn, payload.pin, payload.cl, payload.mot, payload.st, payload.rcn, payload.chute_id, payload]
    );

    const row = await db.query('SELECT wbn, oid, chute_id, payload FROM shipments WHERE wbn = $1', [payload.wbn]);
    console.log('SEEDED_RECORD', JSON.stringify(row.rows[0], null, 2));
  } catch (err) {
    console.error('ERR', err);
    process.exitCode = 1;
  } finally {
    process.exit();
  }
})();
