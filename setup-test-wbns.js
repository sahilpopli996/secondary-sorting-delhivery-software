const db = require('./src/config/db');

(async () => {
  try {
    await db.query(`DELETE FROM shipments WHERE wbn LIKE 'TEST%'`);
    
    const testWBNs = ['TEST001', 'TEST002', 'TEST003', 'TEST004', 'TEST005', 'TEST006', 'TEST007'];
    
    for (let i = 0; i < testWBNs.length; i++) {
      const chute = i < 3 ? '0001' : i < 5 ? '0002' : '0001';
      console.log(`Inserting ${testWBNs[i]} with chute ${chute}`);
      
      const res = await db.query(
        `INSERT INTO shipments (wbn, chute_id, oid, pin, cl, mot, st, sorted, payload) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8)
         RETURNING wbn, chute_id`,
        [testWBNs[i], chute, `ORD-${testWBNs[i]}`, '000000', 'Amazon', 'E', 'SORTED', '{}']
      );
      console.log('  Inserted:', res.rows[0]);
    }
    
    // Verify
    const verify = await db.query(`SELECT wbn, chute_id FROM shipments WHERE wbn LIKE 'TEST%' ORDER BY id`);
    console.log('\nVerification:');
    console.log(verify.rows);
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})();
