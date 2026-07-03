const net = require("net");

const CONTROLLER_IP = "10.0.50.100";
const CONTROLLER_PORT = 4660;
const LOCAL_IP = "10.0.50.10";

const MESSAGE_TYPE = 0x60;
const MASTER_NODE = 1;

const SCANNER_SUB_COMMAND = 0x06;
const ACK_SUB_COMMAND = 0x0c;

const TEST_DURATION_MS = 120000;
const MAX_FRAME_LENGTH = 4096;

const socket = new net.Socket();

let receiveBuffer = Buffer.alloc(0);
let finished = false;
let testTimer = null;
let statusTimer = null;

let acknowledgementCount = 0;
let scannerFrameCount = 0;
let otherFrameCount = 0;

const scannedWbns = [];

function delay(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

/**
 * Build an AT500 CCB packet.
 *
 * Bytes 0-1: frame length, little endian
 * Byte 2: message type 0x60
 * Bytes 3-5: reserved
 * Byte 6: sub-command
 * Byte 7: node
 * Byte 8+: payload
 */
function buildCcb(subCommand, node, data) {
  const payload = Buffer.isBuffer(data)
    ? data
    : Buffer.from(data || []);

  const totalLength = 8 + payload.length;

  const header = Buffer.from([
    totalLength & 0xff,
    (totalLength >> 8) & 0xff,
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

  const payload = Buffer.concat([
    Buffer.from(displayText, "ascii"),
    Buffer.from([0x00])
  ]);

  return buildCcb(
    0x00,
    node,
    payload
  );
}

/**
 * Send one packet through the TCP socket.
 */
function sendPacket(packet, description) {
  return new Promise(function (resolve, reject) {
    if (finished) {
      reject(
        new Error("Test has already finished")
      );
      return;
    }

    if (!socket || socket.destroyed) {
      reject(
        new Error("Socket is closed")
      );
      return;
    }

    console.log("");
    console.log("[TX] " + description);
    console.log(
      "[TX] HEX: " +
      packet.toString("hex")
    );

    socket.write(packet, function (error) {
      if (error) {
        reject(error);
        return;
      }

      console.log(
        "[TX] Packet handed to Windows TCP stack"
      );

      console.log(
        "[TX] Total socket bytes written: " +
        socket.bytesWritten
      );

      resolve();
    });
  });
}

/**
 * Reset and activate master scanner node 1.
 *
 * Sequence:
 * 1. Clear only node 1
 * 2. Set node 1 green
 * 3. Display "1"
 * 4. Turn LED on
 */
async function activateMasterNode() {
  const clearPacket = buildCcb(
    0x01,
    MASTER_NODE
  );

  const colorPacket = buildCcb(
    0x1f,
    MASTER_NODE,
    Buffer.from([
      0x00,
      0x01
    ])
  );

  const displayPacket =
    buildDisplayPacket(
      MASTER_NODE,
      "1"
    );

  const ledPacket = buildCcb(
    0x02,
    MASTER_NODE
  );

  console.log("");
  console.log(
    "========================================"
  );
  console.log(
    "[ACTIVATION] Resetting master node 1"
  );
  console.log(
    "[ACTIVATION] Only node 1 will be cleared"
  );
  console.log(
    "[ACTIVATION] Broadcast node 0xFC is not used"
  );
  console.log(
    "========================================"
  );

  await sendPacket(
    clearPacket,
    "Clear master node 1"
  );

  await delay(1000);

  await sendPacket(
    colorPacket,
    "Set master node 1 to green"
  );

  await delay(500);

  await sendPacket(
    displayPacket,
    'Display "1" on master node 1'
  );

  await delay(500);

  await sendPacket(
    ledPacket,
    "Turn master node 1 LED on"
  );

  await delay(1000);

  console.log("");
  console.log(
    "========================================"
  );
  console.log(
    "[SCANNER] MASTER NODE RESET AND ACTIVATION FINISHED"
  );
  console.log(
    "[SCANNER] Scan one barcode now"
  );
  console.log(
    "[SCANNER] Keep this terminal window open"
  );
  console.log(
    "========================================"
  );
}

/**
 * Extract WBN from a confirmed scanner frame.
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
    console.log(
      "[PARSE] Length mismatch: declared=" +
      declaredLength +
      ", actual=" +
      frame.length
    );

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
    console.log(
      "[PARSE] Scanner payload has no 0x00 separator"
    );

    return null;
  }

  const rawBarcode = payload
    .subarray(separatorIndex + 1)
    .toString("ascii");

  console.log(
    "[PARSE] Raw barcode section: " +
    JSON.stringify(rawBarcode)
  );

  const wbn = rawBarcode
    .replace(/\0/g, "")
    .replace(/\r/g, "")
    .replace(/\n/g, "")
    .trim();

  if (!wbn) {
    return null;
  }

  if (
    !/^[A-Za-z0-9_-]{6,60}$/.test(wbn)
  ) {
    console.log(
      "[PARSE] WBN failed validation: " +
      JSON.stringify(wbn)
    );

    return null;
  }

  return wbn;
}

/**
 * Process one complete AT500 frame.
 */
function processFrame(frame) {
  if (frame.length < 8) {
    console.log(
      "[FRAME] Frame is shorter than 8 bytes"
    );
    return;
  }

  const declaredLength =
    frame.readUInt16LE(0);

  const messageType = frame[2];
  const subCommand = frame[6];
  const sourceNode = frame[7];

  console.log("");
  console.log(
    "----------------------------------------"
  );
  console.log(
    "[FRAME] Complete frame received"
  );
  console.log(
    "[FRAME] HEX: " +
    frame.toString("hex")
  );
  console.log(
    "[FRAME] ASCII: " +
    JSON.stringify(
      frame.toString("ascii")
    )
  );
  console.log(
    "[FRAME] Declared length: " +
    declaredLength
  );
  console.log(
    "[FRAME] Actual length: " +
    frame.length
  );
  console.log(
    "[FRAME] Message type: 0x" +
    messageType
      .toString(16)
      .padStart(2, "0")
  );
  console.log(
    "[FRAME] Sub-command: 0x" +
    subCommand
      .toString(16)
      .padStart(2, "0")
  );
  console.log(
    "[FRAME] Source node: " +
    sourceNode
  );
  console.log(
    "----------------------------------------"
  );

  if (
    messageType === MESSAGE_TYPE &&
    subCommand === ACK_SUB_COMMAND
  ) {
    acknowledgementCount += 1;

    console.log(
      "[FRAME] Acknowledgement/status frame from node " +
      sourceNode
    );

    return;
  }

  if (
    messageType === MESSAGE_TYPE &&
    subCommand === SCANNER_SUB_COMMAND
  ) {
    scannerFrameCount += 1;

    const wbn = extractWbn(frame);

    console.log("");
    console.log(
      "***************************************"
    );
    console.log(
      "[SCANNER] SCANNER FRAME RECEIVED"
    );
    console.log(
      "[SCANNER] Extracted WBN: " +
      String(wbn)
    );
    console.log("***************************************");

    if (wbn) {
      scannedWbns.push({
        number: scannedWbns.length + 1,
        wbn: wbn,
        scannedAt:
          new Date().toISOString()
      });
    }

    return;
  }

  otherFrameCount += 1;

  console.log(
    "[FRAME] Other or unknown frame type"
  );
}

/**
 * Extract complete frames from the TCP byte stream.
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
        "[BUFFER] Invalid frame length " +
        frameLength +
        ". Dropping one byte."
      );

      receiveBuffer =
        receiveBuffer.subarray(1);

      continue;
    }

    if (
      receiveBuffer.length <
      frameLength
    ) {
      console.log(
        "[BUFFER] Partial frame: have=" +
        receiveBuffer.length +
        ", need=" +
        frameLength
      );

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
 * Print final diagnostic summary.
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

  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = null;
  }

  console.log("");
  console.log(
    "========================================"
  );
  console.log(
    "DEBUG TEST FINISHED"
  );
  console.log(
    "Reason: " + reason
  );
  console.log(
    "Socket bytes written: " +
    socket.bytesWritten
  );
  console.log(
    "Socket bytes read: " +
    socket.bytesRead
  );
  console.log(
    "Acknowledgement frames: " +
    acknowledgementCount
  );
  console.log(
    "Scanner frames: " +
    scannerFrameCount
  );
  console.log(
    "Other frames: " +
    otherFrameCount
  );
  console.log(
    "Valid WBNs: " +
    scannedWbns.length
  );
  console.log(
    "========================================"
  );

  if (scannedWbns.length > 0) {
    console.log("");
    console.log(
      "ALL SCANNED WBNS:"
    );
    console.log("");

    scannedWbns.forEach(
      function (record) {
        console.log(
          record.number +
          ". " +
          record.wbn +
          " | " +
          record.scannedAt
        );
      }
    );
  }

  console.log("");

  if (!socket.destroyed) {
    socket.end();

    setTimeout(function () {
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
socket.setTimeout(0);

socket.on(
  "connect",
  async function () {
    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      "[SOCKET] Connected to AT500"
    );
    console.log(
      "[SOCKET] Remote: " +
      socket.remoteAddress +
      ":" +
      socket.remotePort
    );
    console.log(
      "[SOCKET] Local: " +
      socket.localAddress +
      ":" +
      socket.localPort
    );
    console.log(
      "========================================"
    );

    if (socket.localAddress !== LOCAL_IP) {
      console.error(
        "[SOCKET] WARNING: Unexpected local IP"
      );
      console.error(
        "[SOCKET] Expected " +
        LOCAL_IP +
        ", received " +
        socket.localAddress
      );
    }

    try {
      await delay(1000);
      await activateMasterNode();
    } catch (error) {
      console.error(
        "[ACTIVATION] Failed: " +
        error.message
      );

      finishTest(
        "Master-node activation failed"
      );
    }
  }
);

socket.on(
  "data",
  function (chunk) {
    if (finished) {
      return;
    }

    console.log("");
    console.log(
      "[RX] TCP DATA EVENT: " +
      chunk.length +
      " bytes"
    );
    console.log(
      "[RX] RAW HEX: " +
      chunk.toString("hex")
    );
    console.log(
      "[RX] Total socket bytes read: " +
      socket.bytesRead
    );

    receiveBuffer = Buffer.concat([
      receiveBuffer,
      chunk
    ]);

    processReceiveBuffer();
  }
);

socket.on(
  "error",
  function (error) {
    console.error("");
    console.error(
      "[SOCKET ERROR]"
    );
    console.error(
      "Code: " +
      String(error.code)
    );
    console.error(
      "Message: " +
      error.message
    );

    finishTest(
      "Socket error"
    );
  }
);

socket.on(
  "end",
  function () {
    console.log(
      "[SOCKET] AT500 ended the connection"
    );
  }
);

socket.on(
  "close",
  function (hadError) {
    console.log(
      "[SOCKET] Connection closed. Error=" +
      hadError
    );
  }
);

statusTimer = setInterval(
  function () {
    if (finished) {
      return;
    }

    console.log(
      "[STATUS] connected=" +
      (!socket.destroyed) +
      ", bytesWritten=" +
      socket.bytesWritten +
      ", bytesRead=" +
      socket.bytesRead +
      ", ACKs=" +
      acknowledgementCount +
      ", scannerFrames=" +
      scannerFrameCount +
      ", validWbns=" +
      scannedWbns.length
    );
  },
  5000
);

testTimer = setTimeout(
  function () {
    finishTest(
      "Two-minute debug period completed"
    );
  },
  TEST_DURATION_MS
);

process.on(
  "SIGINT",
  function () {
    finishTest(
      "Stopped manually with Ctrl+C"
    );
  }
);

process.on(
  "SIGTERM",
  function () {
    finishTest(
      "Process termination requested"
    );
  }
);

console.log(
  "[SOCKET] Connecting to AT500"
);
console.log(
  "[SOCKET] Controller: " +
  CONTROLLER_IP +
  ":" +
  CONTROLLER_PORT
);
console.log(
  "[SOCKET] Forced local IP: " +
  LOCAL_IP
);

socket.connect({
  host: CONTROLLER_IP,
  port: CONTROLLER_PORT,
  localAddress: LOCAL_IP
});