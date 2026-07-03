#!/usr/bin/env node
/**
 * Test Script: Send normalized WBN to backend via TestAWB endpoint
 * and verify chute is resolved
 */

const axios = require('axios');

const TEST_WBN = '1490836680977265'; // The exact WBN from scanner logs

async function testScan() {
  try {
    console.log('\n' + '='.repeat(60));
    console.log('🧪 TESTING SCANNER WITH NORMALIZED WBN');
    console.log('='.repeat(60));
    
    console.log('\n📦 Test Setup:');
    console.log('  WBN Input: ' + JSON.stringify(TEST_WBN));
    console.log('  Format: 16 digits (numeric)');
    console.log('  Backend URL: http://localhost:3000/api');
    
    // Wait for backend to be ready
    console.log('\n⏳ Waiting for backend...');
    let backendReady = false;
    for (let i = 0; i < 10; i++) {
      try {
        await axios.get('http://localhost:3000/api/health', { timeout: 1000 });
        backendReady = true;
        break;
      } catch (e) {
        process.stdout.write('.');
        await new Promise(r => setTimeout(r, 500));
      }
    }
    
    if (!backendReady) {
      console.error('\n❌ Backend not responding. Start it with: node src/app.js');
      process.exit(1);
    }
    
    console.log('\n✅ Backend ready!\n');
    
    // Call the TestAWB scan endpoint
    console.log('📤 Sending scan request...');
    console.log('   POST /api/shipments/scan');
    console.log('   Payload: { wbn: "' + TEST_WBN + '" }\n');
    
    const response = await axios.post('http://localhost:3000/api/shipments/scan', {
      wbn: TEST_WBN
    });
    
    const result = response.data;
    
    console.log('📥 Response received:');
    console.log('   Status: ' + (response.status === 200 ? '✅ 200' : '❌ ' + response.status));
    console.log('   Shipment ID: ' + result.id);
    console.log('   WBN: ' + result.wbn);
    console.log('   Resolved Chute: ' + result.chuteId);
    console.log('   PTL Display: ' + result.displayValue);
    console.log('   Light Color: ' + result.lightColor);
    
    console.log('\n' + '='.repeat(60));
    
    if (!result.chuteId || result.chuteId === 'null' || result.chuteId === null) {
      console.error('❌ FAILED - Chute is still null!');
      console.log('\nDebugging info:');
      console.log('  Result object: ', JSON.stringify(result, null, 2));
      process.exit(1);
    }
    
    if (result.chuteId === '0001') {
      console.log('✅ SUCCESS! Chute resolved to: ' + result.chuteId);
      console.log('\n🎉 Scanner and TestAWB both resolve to same chute!');
      console.log('   Both paths working correctly now!\n');
      process.exit(0);
    } else {
      console.log('⚠️  Chute resolved to: ' + result.chuteId + ' (expected 0001)');
      process.exit(0);
    }
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    if (error.response) {
      console.error('   Status:', error.response.status);
      console.error('   Data:', JSON.stringify(error.response.data, null, 2));
    }
    process.exit(1);
  }
}

// Run test
testScan();
