"use strict";

const net = require("net");

const CONTROLLER_IP = "10.0.50.100";
const CONTROLLER_PORT = 4660;
const LOCAL_IP = "10.0.50.10";

const PTL_NODE = 4;
const ACTIVE_TIME_MS = 10_000;

const socket = new net.Socket();

let receiveBuffer = Buffer.alloc(0);
let closing = false;

function delay(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

/**
 * AT500 frame structure:
 *
 * Byte 0-1: total frame length, little-endian
 * Byte 2:   message type 0x60
 * Byte 3-5: reserved
 * Byte 6:   command
 * Byte 7:   hardware node
 * Byte 8+:  optional payload
 */
function buildFrame(command, node, payload = Buffer.alloc(0)) {
  const data = Buffer.isBuffer(payload)
    ? payload
    : Buffer.from(payload);

  const totalLength = 8 + data.length;

  const header = Buffer.from([
    totalLength & 0xff,
    (totalLength >> 8) & 0xff,
    0x60,
    0x00,
    0x00,
    0x00,
    command,
    node
  ]);

  return Buffer.concat([header, data]);
}

function sendFrame(frame, description) {
  return new Promise((resolve, reject) => {
    if (socket.destroyed) {
      reject(new Error("Socket is closed"));
      return;
    }

    console.log("");
    console.log(`[TX] ${description}`);
    console.log(`[TX] HEX: ${frame.toString("hex")}`);

    socket.write(frame, (error) => {
      if (error) {
        reject(error);
        return;
      }

      console.log("[TX] Sent");
      resolve();
    });
  });
}

/**
 * Set PTL node 4 to green.
 *
 * Command: 0x1F
 * Payload:
 *   0x00
 *   0x01 = green
 */
function buildGreenFrame() {
  return buildFrame(
    0x1f,
    PTL_NODE,
    Buffer.from([
      0x00,
      0x01
    ])
  );
}

/**
 * Display "4" using a six-character field:
 *
 * "     4"
 *
 * The final 0x00 is the decimal-point/status byte.
 */
function buildDisplayFrame() {
  const display = Buffer.from("     4", "ascii");

  return buildFrame(
    0x00,
    PTL_NODE,
    Buffer.concat([
      display,
      Buffer.from([0x00])
    ])
  );
}

/**
 * Turn PTL node 4 light on.
 */
function buildLedOnFrame() {
  return buildFrame(
    0x02,
    PTL_NODE
  );
}

/**
 * Clear PTL node 4.
 */
function buildClearFrame() {
  return buildFrame(
    0x01,
    PTL_NODE
  );
}

function processFrame(frame) {
  if (frame.length < 8) {
    return;
  }

  const declaredLength = frame.readUInt16LE(0);
  const messageType = frame[2];
  const command = frame[6];
  const sourceNode = frame[7];

  console.log("");
  console.log("----------------------------------------");
  console.log(`[RX] Length: ${declaredLength}`);
  console.log(
    `[RX] Type: 0x${messageType
      .toString(16)
      .padStart(2, "0")}`
  );
  console.log(
    `[RX] Command: 0x${command
      .toString(16)
      .padStart(2, "0")}`
  );
  console.log(`[RX] Source node: ${sourceNode}`);
  console.log(`[RX] HEX: ${frame.toString("hex")}`);
  console.log("----------------------------------------");

  if (command === 0x0c) {
    console.error(
      `[PTL ERROR] Node ${sourceNode} did not execute a command`
    );
  }
}

function processReceiveBuffer() {
  while (receiveBuffer.length >= 3) {
    const frameLength = receiveBuffer.readUInt16LE(0);

    if (frameLength < 8 || frameLength > 4096) {
      console.warn(
        `[BUFFER] Invalid frame length ${frameLength}; dropping one byte`
      );

      receiveBuffer = receiveBuffer.subarray(1);
      continue;
    }

    if (receiveBuffer.length < frameLength) {
      return;
    }

    const frame = Buffer.from(
      receiveBuffer.subarray(0, frameLength)
    );

    receiveBuffer = receiveBuffer.subarray(frameLength);

    processFrame(frame);
  }
}

async function activatePtl4() {
  console.log("");
  console.log("========================================");
  console.log("[TEST] Activating PTL node 4");
  console.log("[TEST] AT730 scanner node 13 is untouched");
  console.log("========================================");

  await sendFrame(
    buildGreenFrame(),
    "Set PTL node 4 to green"
  );

  await delay(5);

  await sendFrame(
    buildDisplayFrame(),
    'Display "4" on PTL node 4'
  );

  await delay(5);

  await sendFrame(
    buildLedOnFrame(),
    "Turn PTL node 4 light on"
  );

  console.log("");
  console.log("========================================");
  console.log("[SUCCESS] PTL node 4 commands sent");
  console.log("[CHECK] PTL 4 should be green and display 4");
  console.log(
    `[CHECK] It will remain active for ${ACTIVE_TIME_MS / 1000} seconds`
  );
  console.log("========================================");

  await delay(ACTIVE_TIME_MS);

  await sendFrame(
    buildClearFrame(),
    "Clear PTL node 4"
  );

  console.log("");
  console.log("========================================");
  console.log("[TEST] PTL node 4 has been cleared");
  console.log("[TEST] Test completed");
  console.log("========================================");

  closeConnection();
}

function closeConnection() {
  if (closing) {
    return;
  }

  closing = true;

  if (!socket.destroyed) {
    socket.end();

    setTimeout(() => {
      if (!socket.destroyed) {
        socket.destroy();
      }
    }, 500);
  }
}

socket.setNoDelay(true);
socket.setKeepAlive(true, 5000);
socket.setTimeout(0);

socket.on("connect", async () => {
  console.log("");
  console.log("========================================");
  console.log("[SOCKET] Connected to AT500");
  console.log(
    `[SOCKET] Local: ${socket.localAddress}:${socket.localPort}`
  );
  console.log(
    `[SOCKET] Remote: ${socket.remoteAddress}:${socket.remotePort}`
  );
  console.log("========================================");

  try {
    await activatePtl4();
  } catch (error) {
    console.error("");
    console.error(`[TEST ERROR] ${error.message}`);
    closeConnection();
  }
});

socket.on("data", (chunk) => {
  console.log("");
  console.log(
    `[TCP RX] Received ${chunk.length} byte(s)`
  );
  console.log(`[TCP RX] HEX: ${chunk.toString("hex")}`);

  receiveBuffer = Buffer.concat([
    receiveBuffer,
    chunk
  ]);

  processReceiveBuffer();
});

socket.on("error", (error) => {
  console.error("");
  console.error(
    `[SOCKET ERROR] ${error.code || "UNKNOWN"}: ${error.message}`
  );

  closeConnection();
});

socket.on("end", () => {
  console.log("[SOCKET] AT500 ended the connection");
});

socket.on("close", (hadError) => {
  console.log(
    `[SOCKET] Connection closed. Error=${hadError}`
  );
});

process.on("SIGINT", async () => {
  console.log("");
  console.log("[TEST] Ctrl+C received");

  try {
    if (!socket.destroyed) {
      await sendFrame(
        buildClearFrame(),
        "Clear PTL node 4 before stopping"
      );
    }
  } catch (error) {
    console.error(
      `[TEST] Could not clear PTL 4: ${error.message}`
    );
  }

  closeConnection();
});

console.log("");
console.log("========================================");
console.log("[TEST] PTL node 4 activation test");
console.log(
  `[TEST] Controller: ${CONTROLLER_IP}:${CONTROLLER_PORT}`
);
console.log(`[TEST] Local IP: ${LOCAL_IP}`);
console.log("[TEST] PTL node: 4");
console.log("[TEST] Scanner node 13 will not be used");
console.log("========================================");

socket.connect({
  host: CONTROLLER_IP,
  port: CONTROLLER_PORT,
  localAddress: LOCAL_IP
});