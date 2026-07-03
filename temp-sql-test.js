const db = require('./src/config/db');
const sql = `INSERT INTO shipments (wbn, oid, cn, pin, cl, mot, st, rcn, chute_id, payload, sorted, sorted_at, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::text, $10, (CASE WHEN $9::text IS NOT NULL THEN TRUE ELSE FALSE END), (CASE WHEN $9::text IS NOT NULL THEN NOW() ELSE NULL END), NOW())
ON CONFLICT (wbn) DO UPDATE SET
  st = EXCLUDED.st,
  cn = EXCLUDED.cn,
  pin = EXCLUDED.pin,
  chute_id = EXCLUDED.chute_id,
  payload = EXCLUDED.payload,
  sorted = CASE WHEN EXCLUDED.chute_id IS NOT NULL THEN TRUE ELSE shipments.sorted END,
  sorted_at = CASE WHEN EXCLUDED.chute_id IS NOT NULL THEN NOW() ELSE shipments.sorted_at END,
  updated_at = NOW()
RETURNING *;
`;
const values = ['WBN', 'ORD-WBN', 'General Hub', '000000', 'Amazon', 'E', 'UD', 'General Hub', null, {test:1}];
db.query(sql, values)
  .then(r => { console.log('ok', r.rows); process.exit(0); })
  .catch(err => { console.error('err', err); process.exit(1); });
