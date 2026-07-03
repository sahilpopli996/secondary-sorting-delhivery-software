const db = require('./src/config/db');

async function verifyPtl2AwbList() {
  try {
    const ptlId = '0002';
    const res = await db.query(
      'SELECT ptl_id, awb_count, awb_list FROM ptl_ids WHERE ptl_id = $1',
      [ptlId]
    );

    if (res.rows.length === 0) {
      console.log(`PTL ${ptlId} not found.`);
      return;
    }

    const row = res.rows[0];
    console.log(`PTL ID: ${row.ptl_id}`);
    console.log(`AWB Count: ${row.awb_count}`);
    console.log('AWB List:', Array.isArray(row.awb_list) ? JSON.stringify(row.awb_list, null, 2) : row.awb_list);
  } catch (err) {
    console.error('ERROR', err.message);
  } finally {
    process.exit(0);
  }
}

verifyPtl2AwbList();
