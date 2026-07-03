const net = require("net");

const CONTROLLER_IP = "10.0.50.100";
const CONTROLLER_PORT = 4660;

const WAIT_TIME_MS = 5 * 60 * 1000; // 5 minutes
const MAX_FRAME_LENGTH = 4096;

const socket = new net.Socket();

let receiveBuffer = Buffer.alloc(0);
let finished = false;
let timeoutHandle = null;

/**
 * Close this one-time test safely.
 */
function finish(reason) {
  if (finished) {
    return;
  }

  finished = true;

  if (timeoutHandle) {
    clearTimeout(timeoutHandle);
    timeoutHandle = null;
  }

  console.log(`\n[TEST] Finishing: ${reason}`);

  if (!socket.destroyed) {
    socket.end();
  }
}

/**
 * Extract a barcode using the exact layout observed in
 * the earlier successful scanner packet:
 *
 * bytes 0-7  = CCB header
 * payload    = leading field + 0x00 + barcode + CR/LF
 *
 * This function is used only after a complete CCB frame
 * has been received.
 */
function extractBarcode(frame) {
  if (!Buffer.isBuffer(frame) || frame.length < 10) {
    return null;
  }

  const declaredLength = frame.readUInt16LE(0);
  const messageType = frame[2];
  const subCommand = frame[6];

  if (declaredLength !== frame.length) {
    return null;
  }

  // Values observed during your successful test.
  if (messageType !== 0x60 || subCommand !== 0x06) {
    return null;
  }

  const payload = frame.subarray(8);
  const separatorIndex = payload.indexOf(0x00);

  if (separatorIndex === -1) {
    return null;
  }

  const barcode = payload
    .subarray(separatorIndex + 1)
    .toString("ascii")
    .replace(/\0/g, "")
    .replace(/\r/g, "")
    .replace(/\n/g, "")
    .trim();

  if (!/^[A-Za-z0-9_-]{6,60}$/.test(barcode)) {
    return null;
  }

  return barcode;
}

/**
 * Process complete frames using the AT500 two-byte
 * little-endian length prefix.
 */
function processReceiveBuffer() {
  while (receiveBuffer.length >= 2 && !finished) {
    const frameLength = receiveBuffer.readUInt16LE(0);

    if (
      frameLength < 8 ||
      frameLength > MAX_FRAME_LENGTH
    ) {
      console.error(
        `[RX] Invalid frame length ${frameLength}; dropping one byte`
      );

      receiveBuffer = receiveBuffer.subarray(1);
      continue;
    }

    if (receiveBuffer.length < frameLength) {
      console.log(
        `[RX] Partial frame: have ${receiveBuffer.length}, need ${frameLength}`
      );

      return;
    }

    const frame = Buffer.from(
      receiveBuffer.subarray(0, frameLength)
    );

    receiveBuffer =
      receiveBuffer.subarray(frameLength);

    console.log("\n==========================================");
    console.log("[RX] Complete frame received");
    console.log("[RX] Hex:", frame.toString("hex"));
    console.log(
      "[RX] ASCII:",
      JSON.stringify(frame.toString("ascii"))
    );
    console.log("[RX] Bytes:", [...frame]);

    console.log("[RX] Header:", {
      declaredLength: frame.readUInt16LE(0),
      messageType: `0x${frame[2]
        .toString(16)
        .padStart(2, "0")}`,
      subCommand: `0x${frame[6]
        .toString(16)
        .padStart(2, "0")}`,
      sourceNode: frame[7]
    });

    console.log("==========================================");

    const barcode = extractBarcode(frame);

    if (!barcode) {
      console.log(
        "[RX] This frame did not match the previously observed scanner format."
      );

      continue;
    }

    console.log("\n**************************************");
    console.log("SCANNED WBN:");
    console.log(barcode);
    console.log("**************************************\n");

    finish(`barcode received: ${barcode}`);
  }
}

// Important: this script sends absolutely no commands.
socket.setNoDelay(true);
socket.setKeepAlive(true, 5000);
socket.setTimeout(0);

socket.connect(
  CONTROLLER_PORT,
  CONTROLLER_IP,
  () => {
    console.log("==========================================");
    console.log("[TEST] Connected to AT500");
    console.log(
      `[TEST] ${CONTROLLER_IP}:${CONTROLLER_PORT}`
    );
    console.log("[TEST] No command has been sent.");
    console.log("[TEST] Scan one barcode now.");
    console.log("[TEST] Waiting for up to 5 minutes.");
    console.log("==========================================");

    timeoutHandle = setTimeout(() => {
      console.error(
        "\n[TEST] No TCP data was received within 5 minutes."
      );

      finish("no incoming data");
    }, WAIT_TIME_MS);
  }
);

socket.on("data", (chunk) => {
  if (finished) {
    return;
  }

  console.log(
    `\n[RX] Raw TCP chunk received: ${chunk.length} bytes`
  );
  console.log("[RX] Chunk hex:", chunk.toString("hex"));
  console.log(
    "[RX] Chunk ASCII:",
    JSON.stringify(chunk.toString("ascii"))
  );

  receiveBuffer = Buffer.concat([
    receiveBuffer,
    chunk
  ]);

  processReceiveBuffer();
});

socket.on("error", (error) => {
  console.error("\n[TEST] Socket error:");
  console.error("Code:", error.code);
  console.error("Message:", error.message);

  finish("socket error");
});

socket.on("end", () => {
  console.log("[TEST] Controller ended the connection.");
});

socket.on("close", () => {
  console.log("[TEST] TCP connection closed.");
});