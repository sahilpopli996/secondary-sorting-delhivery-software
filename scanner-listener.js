const readline = require('readline');
const http = require('http');

console.clear();
console.log("=================================================================");
console.log("       ⚡ INDUSTRIAL BARCODE SCANNER LIVE HARDWARE LISTENER ⚡   ");
console.log("=================================================================");
console.log("👉 INSTRUCTIONS: Keep this window active and click your cursor below.");
console.log("👉 READY: Pull your scanner trigger now to process a package...\n");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
});

rl.on('line', (line) => {
    const rawBarcode = line.trim();
    if (!rawBarcode) return;

    console.log(`\n📡 [Hardware Trigger] Barcode Captured: "${rawBarcode}"`);
    console.log(`⏳ Forwarding lookup to local sorting engine backend...`);

    const payloadData = JSON.stringify({
        barcodes: [rawBarcode]
    });

    const networkOptions = {
        hostname: 'localhost',
        port: 3000,
        path: '/api/shipments',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payloadData)
        }
    };

    const request = http.request(networkOptions, (response) => {
        let executionResponseBuffer = '';

        response.on('data', (chunk) => {
            executionResponseBuffer += chunk;
        });

        response.on('end', () => {
            console.log("=================================================");
            if (response.statusCode === 200) {
                try {
                    const result = JSON.parse(executionResponseBuffer);
                    const delhiveryPayload = result.delhivery || result.payload?.delhivery || result;

                    console.log(`🎯 SORT DECISION            : MOVE TO CHUTE -> [ ${result.chute_id || 'N/A'} ]`);
                    console.log(`📦 Waybill Number Assigned  : ${delhiveryPayload.wbn || result.wbn || rawBarcode}`);
                    console.log('📦 LIVE DELHIVERY PAYLOAD  :');
                    console.log(JSON.stringify(delhiveryPayload, null, 2));
                } catch (e) {
                    console.log("💥 Error parsing sorting response.");
                }
            } else if (response.statusCode === 404) {
                // Stripped out Case 3 logs entirely. Standard quiet industrial drop notification.
                console.log(`🛑 SORT DECISION            : !!! MACHINE REJECT !!!`);
            } else {
                console.log(`💥 Sorter Pipeline Exception: Code ${response.statusCode}`);
            }
            console.log("=================================================");
        });
    });

    request.on('error', (error) => {
        console.error(`❌ Network Communication Fault: Ensure your main server is running on port 3000.`);
    });

    request.write(payloadData);
    request.end();
});