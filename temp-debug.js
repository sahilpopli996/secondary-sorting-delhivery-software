const db = require('./src/config/db');
const payload = { source: 'ibo_rejection', scan: {}, delhivery: { chute_id: null }, warning: 'Invalid AWB format' };

// Test shipment INSERT
const sql1 = `INSERT INTO shipments (wbn, oid, cn, pin, cl, mot, st, rcn, chute_id, payload, sorted, sorted_at, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::text, $10::jsonb, (CASE WHEN $9::text IS NOT NULL THEN TRUE ELSE FALSE END), (CASE WHEN $9::text IS NOT NULL THEN NOW() ELSE NULL END), NOW()) ON CONFLICT (wbn) DO UPDATE SET st=EXCLUDED.st, cn=EXCLUDED.cn, pin=EXCLUDED.pin, chute_id=EXCLUDED.chute_id, payload=EXCLUDED.payload, sorted=CASE WHEN EXCLUDED.chute_id IS NOT NULL THEN TRUE ELSE shipments.sorted END, sorted_at=CASE WHEN EXCLUDED.chute_id IS NOT NULL THEN NOW() ELSE shipments.sorted_at END, updated_at=NOW() RETURNING *;`;
const vals1 = ['TEST1', 'ORD-TEST1', 'General Hub', '000000', 'Amazon', 'E', 'UNSORTED', 'General Hub', null, payload];

db.query(sql1, vals1).then(r => { console.log('INSERT ok'); return db.query(`UPDATE shipments SET payload=$1::jsonb WHERE wbn=$2`, [payload, 'TEST1']); }).then(r => { console.log('UPDATE ok'); process.exit(0); }).catch(err => { console.error('ERROR:', err.message || err); process.exit(1); });
