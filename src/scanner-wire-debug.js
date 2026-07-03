
const net = require("net");

const CONTROLLER_IP = "10.0.50.100";
const CONTROLLER_PORT = 4660;

const MESSAGE_TYPE = 0x60;
const MASTER_NODE = 1;

// Confirmed from your hardware testing.
const SCANNER_SUB_COMMAND = 0x06;
const ACK_SUB_COMMAND = 0x0c;

const TEST_DURATION_MS = 60 * 1000;
const MAX_FRAME_LENGTH = 4096;

const socket = new net.Socket();

let receiveBuffer = Buffer.alloc(0);
let testTimer = null;
let finished = false;

// Stores every scan, including repeated WBNs.
const scannedWbns = [];

// Keeps scanner re-arming operations in order.
let rearmQueue = Promise.resolve();

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Build an AT500 CCB packet.
 */
function buildCcb(
  subCommand,
  node,
  data = Buffer.alloc(0)
) {
  const payload = Buffer.isBuffer(data)
    ? data
    : Buffer.from(data);

  const length = 8 + payload.length;

  const header = Buffer.from([
    length & 0xff,
    (length >> 8) & 0xff,
    MESSAGE_TYPE,
    0x00,
    0x00,
    0x00,
    subCommand,
    node
  ]);

  return Buffer.concat([
    header,
    payload
  ]);
}

/**
 * Build a six-character display packet.
 */
function buildDisplayPacket(node, text) {
  const displayText = String(text)
    .slice(-6)
    .padStart(6, " ");

  return buildCcb(
    0x00,
    node,
    Buffer.concat([
      Buffer.from(displayText, "ascii"),
      Buffer.from([0x00])
    ])
  );
}

/**
 * Send one packet through the current TCP connection.
 */
function sendPacket(packet, description) {
  return new Promise((resolve, reject) => {
    if (
      finished ||
      socket.destroyed
    ) {
      reject(
        new Error(
          "Cannot send because the test connection is closed"
        )
      );

      return;
    }

    console.log(`[TX] ${description}`);

    socket.write(packet, (error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

/**
 * Activates node 1 so the scanner data is forwarded
 * from AT500 to this TCP connection.
 *
 * No broadcast clear command is used.
 */
async function activateMasterScannerNode() {
  if (finished) {
    return;
  }

  const colorPacket = buildCcb(
    0x1f,
    MASTER_NODE,
    Buffer.from([
      0x00,
      0x01
    ])
  );

  const displayPacket = buildDisplayPacket(
    MASTER_NODE,
    "1"
  );

  const ledOnPacket = buildCcb(
    0x02,
    MASTER_NODE
  );

  await sendPacket(
    colorPacket,
    "Set master node 1 to green"
  );

  await delay(200);

  await sendPacket(
    displayPacket,
    'Display "1" on master node 1'
  );

  await delay(200);

  await sendPacket(
    ledOnPacket,
    "Turn master node 1 LED on"
  );

  await delay(200);
}

/**
 * Re-arm the scanner after every successful scan.
 */
function rearmScanner() {
  rearmQueue = rearmQueue
    .catch(() => {
      // Prevent one failure from breaking future re-arm attempts.
    })
    .then(async () => {
      if (finished) {
        return;
      }

      console.log(
        "[SCANNER] Re-arming master node for next barcode..."
      );

      await activateMasterScannerNode();

      if (!finished) {
        console.log(
          "[SCANNER] Ready for next barcode"
        );
      }
    })
    .catch((error) => {
      if (!finished) {
        console.error(
          "[SCANNER] Re-arm failed:",
          error.message
        );
      }
    });
}

/**
 * Extract a WBN from the confirmed scanner frame.
 *
 * Confirmed format:
 *
 * bytes 0-1 = total frame length
 * byte 2    = message type 0x60
 * byte 6    = scanner sub-command 0x06
 * byte 7    = source node 1
 * payload   = six-character value
 *             0x00 separator
 *             barcode
 *             CR/LF
 */
function extractWbn(frame) {
  if (
    !Buffer.isBuffer(frame) ||
    frame.length < 10
  ) {
    return null;
  }

  const declaredLength =
    frame.readUInt16LE(0);

  const messageType = frame[2];
  const subCommand = frame[6];
  const sourceNode = frame[7];

  if (declaredLength !== frame.length) {
    return null;
  }

  if (messageType !== MESSAGE_TYPE) {
    return null;
  }

  if (
    subCommand !== SCANNER_SUB_COMMAND ||
    sourceNode !== MASTER_NODE
  ) {
    return null;
  }

  const payload = frame.subarray(8);

  const separatorIndex =
    payload.indexOf(0x00);

  if (separatorIndex === -1) {
    return null;
  }

  const wbn = payload
    .subarray(separatorIndex + 1)
    .toString("ascii")
    .replace(/\0/g, "")
    .replace(/\r/g, "")
    .replace(/\n/g, "")
    .trim();

  if (
    !/^[A-Za-z0-9_-]{6,60}$/.test(wbn)
  ) {
    return null;
  }

  return wbn;
}

/**
 * Handle one complete AT500 frame.
 */
function processFrame(frame) {
  if (frame.length < 8) {
    return;
  }

  const messageType = frame[2];
  const subCommand = frame[6];
  const sourceNode = frame[7];

  if (messageType !== MESSAGE_TYPE) {
    console.log(
      `[RX] Ignoring message type 0x${messageType
        .toString(16)
        .padStart(2, "0")}`
    );

    return;
  }

  if (subCommand === ACK_SUB_COMMAND) {
    console.log(
      `[RX] Acknowledgement received from node ${sourceNode}`
    );

    return;
  }

  const wbn = extractWbn(frame);

  if (!wbn) {
    console.log(
      `[RX] Ignored frame: command=0x${subCommand
        .toString(16)
        .padStart(2, "0")}, node=${sourceNode}`
    );

    return;
  }

  const scanRecord = {
    number: scannedWbns.length + 1,
    wbn,
    scannedAt: new Date().toISOString()
  };

  scannedWbns.push(scanRecord);

  console.log("\n========================================");
  console.log(
    `[SCANNER] Scan #${scanRecord.number}`
  );
  console.log(`[SCANNER] WBN: ${wbn}`);
  console.log(
    `[SCANNER] Total scanned: ${scannedWbns.length}`
  );
  console.log("========================================\n");

  // Prepare node 1 for the next scan.
  rearmScanner();
}

/**
 * TCP can split one frame across multiple chunks or
 * combine multiple frames in one chunk.
 */
function processReceiveBuffer() {
  while (
    receiveBuffer.length >= 2 &&
    !finished
  ) {
    const frameLength =
      receiveBuffer.readUInt16LE(0);

    if (
      frameLength < 8 ||
      frameLength > MAX_FRAME_LENGTH
    ) {
      console.error(
        `[RX] Invalid frame length ${frameLength}. Dropping one byte.`
      );

      receiveBuffer =
        receiveBuffer.subarray(1);

      continue;
    }

    if (
      receiveBuffer.length <
      frameLength
    ) {
      // Wait for the rest of the frame.
      return;
    }

    const frame = Buffer.from(
      receiveBuffer.subarray(
        0,
        frameLength
      )
    );

    receiveBuffer =
      receiveBuffer.subarray(
        frameLength
      );

    processFrame(frame);
  }
}

/**
 * Print all scanned WBNs and close the connection.
 */
function finishTest(reason) {
  if (finished) {
    return;
  }

  finished = true;

  if (testTimer) {
    clearTimeout(testTimer);
    testTimer = null;
  }

  console.log("\n");
  console.log("========================================");
  console.log("SCANNER TEST FINISHED");
  console.log(`Reason: ${reason}`);
  console.log(
    `Total WBNs scanned: ${scannedWbns.length}`
  );
  console.log("========================================");

  if (scannedWbns.length === 0) {
    console.log("No WBNs were scanned.");
  } else {
    console.log("\nALL SCANNED WBNS:\n");

    scannedWbns.forEach((scan) => {
      console.log(
        `${scan.number}. ${scan.wbn} | ${scan.scannedAt}`
      );
    });
  }

  console.log("\n========================================");
  console.log("[TEST] Closing TCP connection");
  console.log("========================================\n");

  if (!socket.destroyed) {
    socket.end();

    setTimeout(() => {
      if (!socket.destroyed) {
        socket.destroy();
      }
    }, 1000);
  }
}

/**
 * Socket configuration.
 */
socket.setNoDelay(true);
socket.setKeepAlive(true, 10000);

// Do not close because of inactivity.
socket.setTimeout(0);

/**
 * Connect to AT500.
 */
socket.connect(
  CONTROLLER_PORT,
  CONTROLLER_IP,
  async () => {
    console.log("========================================");
    console.log("[TEST] Connected to AT500");
    console.log(
      `[TEST] Remote: ${CONTROLLER_IP}:${CONTROLLER_PORT}`
    );
    console.log(
      `[TEST] Local: ${socket.localAddress}:${socket.localPort}`
    );
    console.log("========================================");

    try {
      await activateMasterScannerNode();

      console.log(
        "[SCANNER] Master scanner node is active"
      );
      console.log(
        "[SCANNER] Scan as many barcodes as possible"
      );
      console.log(
        "[SCANNER] Connection will close after 60 seconds"
      );
      console.log("========================================");

      // The 60-second timer starts after the scanner is ready.
      testTimer = setTimeout(() => {
        finishTest(
          "60-second scanning period completed"
        );
      }, TEST_DURATION_MS);
    } catch (error) {
      console.error(
        "[TEST] Could not activate scanner node:",
        error.message
      );

      finishTest(
        "Master scanner activation failed"
      );
    }
  }
);

/**
 * Receive AT500 data.
 */
socket.on("data", (chunk) => {
  if (finished) {
    return;
  }

  console.log(
    `[RX] Received ${chunk.length} bytes`
  );

  receiveBuffer = Buffer.concat([
    receiveBuffer,
    chunk
  ]);

  processReceiveBuffer();
});

socket.on("error", (error) => {
  console.error("\n[SOCKET ERROR]");
  console.error(`Code: ${error.code}`);
  console.error(`Message: ${error.message}`);

  finishTest("TCP socket error");
});

socket.on("end", () => {
  console.log(
    "[SOCKET] AT500 ended the connection"
  );
});

socket.on("close", (hadError) => {
  console.log(
    `[SOCKET] TCP connection closed. Error=${hadError}`
  );
});

/**
 * Ctrl+C prints everything collected so far.
 */
process.on("SIGINT", () => {
  console.log(
    "\n[TEST] Stopped manually with Ctrl+C"
  );

  finishTest("Stopped manually");
});

