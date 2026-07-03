const WBN = "44141210001724";

async function test() {
  console.log("\n=== Testing PTL Activation for WBN:", WBN, "===\n");

  // Step 1: Scan
  console.log("1. Scanning WBN...");
  const t1 = Date.now();
  const scanRes = await fetch("http://localhost:3000/api/shipments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ barcodes: [WBN] })
  });

  const scanData = await scanRes.json();
  const t2 = Date.now();
  const chuteId = scanData?.chute_id || scanData?.payload?.delhivery?.chute_id;
  const lightColor = scanData?.light_color || "green";

  console.log(`✓ Scan completed in ${t2-t1}ms`);
  console.log("✓ Scan response:", { chuteId, lightColor });
  
  if (!chuteId) {
    console.error("❌ No chute_id found!");
    return;
  }

  await new Promise(r => setTimeout(r, 500));

  // Step 2: Activate PTL
  console.log("\n2. Calling /api/ptl-activate...");
  console.log("Request payload:", { chuteId, lightColor });
  
  const t3 = Date.now();
  const ptlRes = await fetch("http://localhost:3000/api/ptl-activate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chuteId, lightColor })
  });

  const ptlData = await ptlRes.json();
  const t4 = Date.now();
  
  console.log(`✓ PTL activation completed in ${t4-t3}ms`);
  console.log("✓ PTL response status:", ptlRes.status);
  
  if (ptlRes.status !== 200) {
    console.error("❌ PTL Error Response:");
    console.error(JSON.stringify(ptlData, null, 2));
  } else {
    console.log("✅ SUCCESS");
    console.log("PTL response:", JSON.stringify(ptlData, null, 2));
  }
}

test().catch(console.error);
