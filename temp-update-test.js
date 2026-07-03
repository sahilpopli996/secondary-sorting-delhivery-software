const db = require('./src/config/db');
const sql = `UPDATE shipments SET oid=$1, cn=$2, pin=$3, cl=$4, mot=$5, st=$6, rcn=$7, chute_id=$8, payload=$9, sorted=TRUE, sorted_at=NOW(), updated_at=NOW() WHERE wbn=$10 RETURNING *;`;
const values = ['ORD-WBN2', 'General Hub', '000000', 'Amazon', 'E', 'UD', 'General Hub', null, {test:2}, 'WBN'];
db.query(sql, values)
  .then(r => { console.log('ok', JSON.stringify(r.rows)); process.exit(0); })
  .catch(err => { console.error('err', err.message || err); process.exit(1); });
