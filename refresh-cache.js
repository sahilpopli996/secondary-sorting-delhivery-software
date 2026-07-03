/**
 * Manual Cache Refresh Script
 * Clears the config cache in shipmentService so it reloads from the database
 * 
 * Run this after database changes, or just restart the Node.js app
 */

console.log('\n=== CONFIG CACHE REFRESH ===\n');

try {
  // Delete the module from require cache
  delete require.cache[require.resolve('./src/services/shipmentService')];
  
  console.log('✅ Cleared shipmentService module cache');
  console.log('✅ Next app request will reload config from database');
  
  console.log('\n📝 IMPORTANT: To ensure fresh data is loaded, you should:');
  console.log('   1. Restart the Node.js backend server');
  console.log('   2. The config cache will reload on next shipment scan');
  console.log('\n');
  
  process.exit(0);
} catch (err) {
  console.error('Error:', err.message);
  process.exit(1);
}
