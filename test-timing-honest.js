/**
 * Test script to measure HONEST timing from button click to PTL light ON
 * WBN: 47073310689883
 */

const http = require('http');

// Test WBN
const TEST_WBN = "47073310689883";
const API_HOST = "localhost";
const API_PORT = 3000;

function makeRequest(path, method = "POST", body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: API_HOST,
      port: API_PORT,
      path: path,
      method: method,
      headers: {
        "Content-Type": "application/json"
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: parsed
          });
        } catch (err) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: data
          });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTimingTest() {
  console.log(`\n${'═'.repeat(80)}`);
  console.log(`🧪 HONEST TIMING TEST`);
  console.log(`${'═'.repeat(80)}\n`);

  console.log(`📋 Test Configuration:`);
  console.log(`   WBN: ${TEST_WBN}`);
  console.log(`   API: http://${API_HOST}:${API_PORT}\n`);

  // ⏱️ STEP 1: Simulate button click
  console.log(`${'─'.repeat(80)}`);
  console.log(`⏱️  STEP 1: "Scan WBN" Button Click`);
  console.log(`${'─'.repeat(80)}`);
  
  const globalStartTime = Date.now();
  console.log(`   🔘 Button clicked at: ${globalStartTime} (unix timestamp)`);
  console.log(`   ⏳ Starting scan flow...\n`);

  // ⏱️ STEP 2: Send WBN scan
  console.log(`${'─'.repeat(80)}`);
  console.log(`⏱️  STEP 2: POST /api/shipments (Scan Processing)`);
  console.log(`${'─'.repeat(80)}`);
  
  const scanStartTime = Date.now();
  console.log(`   📤 Sending WBN scan at: ${scanStartTime}`);
  
  try {
    const scanRes = await makeRequest("/api/shipments", "POST", {
      barcodes: [TEST_WBN],
      scanStartTime: scanStartTime
    });

    const scanEndTime = Date.now();
    const scanDuration = scanEndTime - scanStartTime;

    console.log(`   ✅ Response received at: ${scanEndTime}`);
    console.log(`   ⏱️  Scan processing time: ${scanDuration}ms\n`);

    if (scanRes.statusCode !== 200) {
      console.log(`   ❌ Error: ${scanRes.statusCode}`);
      console.log(`   Response:`, scanRes.body);
      return;
    }

    const scanData = scanRes.body;
    console.log(`   📊 Scan Response:`);
    console.log(`      Status: ${scanData.status || 'unknown'}`);
    console.log(`      Chute ID: ${scanData.chute_id || 'N/A'}`);
    console.log(`      Light Color: ${scanData.light_color || 'N/A'}`);
    console.log(`      Scan Count: ${scanData.scan_count || 'N/A'}\n`);

    const chuteId = scanData.chute_id;
    const lightColor = scanData.light_color || "green";

    if (!chuteId) {
      console.log(`   ❌ No chute_id received - PTL cannot be activated`);
      return;
    }

    // ⏱️ STEP 3: Send PTL activation
    console.log(`${'─'.repeat(80)}`);
    console.log(`⏱️  STEP 3: POST /api/ptl-activate (Hardware Activation)`);
    console.log(`${'─'.repeat(80)}`);

    const ptlStartTime = Date.now();
    console.log(`   📤 Sending PTL activation at: ${ptlStartTime}`);
    console.log(`      Chute ID: ${chuteId}`);
    console.log(`      Light Color: ${lightColor}`);
    console.log(`      Scan Start Time: ${scanStartTime}\n`);

    const ptlRes = await makeRequest("/api/ptl-activate", "POST", {
      chuteId: chuteId,
      lightColor: lightColor,
      scanStartTime: scanStartTime  // ✅ Pass original scan start time
    });

    const ptlEndTime = Date.now();
    const ptlDuration = ptlEndTime - ptlStartTime;
    const totalEndToEndTime = ptlEndTime - globalStartTime;

    console.log(`   ✅ PTL Response received at: ${ptlEndTime}`);
    console.log(`   ⏱️  PTL activation time: ${ptlDuration}ms\n`);

    if (ptlRes.statusCode !== 200) {
      console.log(`   ⚠️  Hardware Error: ${ptlRes.statusCode}`);
      console.log(`   Error: ${ptlRes.body.error}\n`);

      // Even on error, show timing data if available
      if (ptlRes.body.timing) {
        const timing = ptlRes.body.timing;
        console.log(`${'═'.repeat(80)}`);
        console.log(`⏱️  TIMING DATA (Time to Error)`);
        console.log(`${'═'.repeat(80)}\n`);

        console.log(`🎯 TIME UNTIL ERROR:`);
        console.log(`   Button Click → Error: ${timing.timeToError}ms\n`);

        console.log(`📈 TIME DISTRIBUTION:\n`);
        console.log(`   1️⃣  Scan Processing (WBN → Chute lookup):`);
        console.log(`       ${scanDuration}ms\n`);

        console.log(`   2️⃣  PTL Route Processing (Backend processing until error):`);
        console.log(`       ${timing.timingBreakdown.backendProcessingTime}ms\n`);

        console.log(`💾 RAW TIMING DATA:`);
        console.log(`   Scan start time: ${timing.scanStartTime}`);
        console.log(`   Route start time: ${timing.routeStartTime}`);
        console.log(`   Route end time: ${timing.routeEndTime}\n`);

        console.log(`${'═'.repeat(80)}`);
        console.log(`Hardware connection failed - but we measured the timing before error!`);
        console.log(`${'═'.repeat(80)}\n`);
      }
      return;
    }

    const ptlData = ptlRes.body.data;
    
    // 🔍 Debug: Show full response structure
    console.log(`\n🔍 DEBUG - Full Response Structure:`);
    console.log(`   data keys: ${Object.keys(ptlData).join(", ")}`);
    if (ptlData?.timingBreakdown) {
      console.log(`   timingBreakdown: ${JSON.stringify(ptlData.timingBreakdown)}`);
    }
    console.log(`\n`);
    
    // ⏱️ STEP 4: Display Results
    console.log(`${'═'.repeat(80)}`);
    console.log(`📊 TIMING RESULTS - HONEST & COMPLETE MEASUREMENT`);
    console.log(`${'═'.repeat(80)}\n`);

    console.log(`🎯 TOTAL END-TO-END TIME:`);
    console.log(`   Button Click → PTL Light ON: ${totalEndToEndTime}ms\n`);

    console.log(`📈 TIME DISTRIBUTION:\n`);

    console.log(`   1️⃣  Scan Processing (WBN → Chute lookup):`);
    console.log(`       ${scanDuration}ms\n`);

    console.log(`   2️⃣  PTL Activation (Backend route + Hardware):`);
    console.log(`       ${ptlDuration}ms\n`);

    console.log(`   💡 Breakdown of PTL Activation Time (${ptlDuration}ms):`);
    if (ptlData?.timingBreakdown) {
      const breakdown = ptlData.timingBreakdown;
      console.log(`       • Hardware Communication: ${breakdown.hardwareCommunicationTime || 'N/A'}ms`);
      console.log(`       • Backend Processing: ${breakdown.backendProcessingTime || 'N/A'}ms`);
      console.log(`       • Total PTL Route: ${breakdown.totalButtonClickToLightON || 'N/A'}ms\n`);
    } else if (ptlData?.elapsedTime) {
      console.log(`       • Hardware Communication: ${ptlData.elapsedTime}ms`);
      console.log(`       • Backend Processing: ${ptlDuration - ptlData.elapsedTime}ms\n`);
    } else {
      console.log(`       (No breakdown available)\n`);
    }

    console.log(`💾 COMPLETE TIMING BREAKDOWN:\n`);
    console.log(`   Timeline:\n`);
    console.log(`   ${globalStartTime} ──── Scan Button Clicked`);
    console.log(`   ${scanStartTime}   └──(+${scanStartTime - globalStartTime}ms) Scan API called\n`);
    console.log(`   ${scanEndTime}  └──(+${scanDuration}ms) Scan API returned\n`);
    console.log(`   ${ptlStartTime}  └──(+${ptlStartTime - globalStartTime}ms) PTL activation called`);
    console.log(`   ${ptlEndTime}      └──(+${ptlDuration}ms) PTL activation returned\n`);
    
    console.log(`   📊 Breakdown by operation:\n`);
    console.log(`      Scan Phase:          ${scanDuration}ms (${(scanDuration / totalEndToEndTime * 100).toFixed(1)}% of total)`);
    console.log(`      PTL Phase:           ${ptlDuration}ms (${(ptlDuration / totalEndToEndTime * 100).toFixed(1)}% of total)`);
    console.log(`      ─────────────────────────────`);
    console.log(`      TOTAL:               ${totalEndToEndTime}ms (100%)\n`);

    console.log(`✅ ACTIVATION DETAILS:`);
    console.log(`   Chute: ${ptlData?.chuteId}`);
    console.log(`   Node: ${ptlData?.nodeNumber}`);
    console.log(`   Shipments: ${ptlData?.awbCount}`);
    console.log(`   LED Color: ${ptlData?.lightColor}\n`);

    console.log(`${'═'.repeat(80)}`);
    console.log(`🏁 TEST COMPLETE`);
    console.log(`${'═'.repeat(80)}\n`);

  } catch (err) {
    console.error(`❌ Error during test:`, err.message);
    console.error(err);
  }
}

// Run the test
runTimingTest().catch(console.error);
