"use strict";

const net = require("net");

const CONTROLLER_IP = "10.0.50.100";
const CONTROLLER_PORT = 4660;
const LOCAL_IP = "10.0.50.10";

const mode = String(process.argv[2] || "").toLowerCase();
const requestedAddress = Number(process.argv[3]);
const confirmed = process.argv.includes("--confirm");

const socket = new net.Socket();

let receiveBuffer = Buffer.alloc(0);
let finished = false;
let responseTimer = null;

function buildFrame(command, node, data = Buffer.alloc(0)) {
  const payload = Buffer.isBuffer(data)
    ? data
    : Buffer.from(data);

  const length = 8 + payload.length;

  return Buffer.concat([
    Buffer.from([
      length & 0xff,
      (length >> 8) & 0xff,
      0x60,
      0x00,
      0x00,
      0x00,
      command,
      node
    ]),
    payload
  ]);
}

/*
 * Advanced node-address checking mode:
 *
 * 09 00 60 00 00 00 FB FC 00
 */
function buildCheckAddressFrame() {
  return buildFrame(
    0xfb,
    0xfc,
    Buffer.from([0x00])
  );
}

/*
 * Advanced node-address setup mode:
 *
 * 0B 00 60 00 00 00 FB FC <new> 55 AA
 */
function buildAssignAddressFrame(newAddress) {
  return buildFrame(
    0xfb,
    0xfc,
    Buffer.from([
      newAddress,
      0x55,
      0xaa
    ])
  );
}

/*
 * Ask the AT500 for all device statuses.
 *
 * This is also a safe non-FB command used to exit
 * checking/setup mode.
 *
 * 07 00 60 00 00 00 09
 */
function buildStatusFrame() {
  return Buffer.from(
    "07006000000009",
    "hex"
  );
}

function sendFrame(frame, description) {
  return new Promise((resolve, reject) => {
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

function finish(reason) {
  if (finished) {
    return;
  }

  finished = true;

  if (responseTimer) {
    clearTimeout(responseTimer);
    responseTimer = null;
  }

  console.log("");
  console.log(`[RESULT] ${reason}`);

  if (!socket.destroyed) {
    socket.end();

    setTimeout(() => {
      if (!socket.destroyed) {
        socket.destroy();
      }
    }, 500);
  }
}

async function exitAddressMode() {
  try {
    await sendFrame(
      buildStatusFrame(),
      "Exit address mode using status request"
    );
  } catch (error) {
    console.error(
      `[EXIT ERROR] ${error.message}`
    );
  }
}

function parseStatusFrame(frame) {
  if (
    frame.length < 43 ||
    frame[6] !== 0x09
  ) {
    return;
  }

  const maximumNode = frame[7];

  /*
   * Raw frame:
   * bytes 8-10  = compatibility/reserved data
   * bytes 11-42 = 32 status bytes
   */
  const statusBytes = frame.subarray(11, 43);

  const connectedNodes = [];

  const maximumToCheck = Math.min(
    maximumNode,
    200
  );

  for (
    let node = 1;
    node <= maximumToCheck;
    node += 1
  ) {
    const zeroBasedNode = node - 1;
    const byteIndex =
      Math.floor(zeroBasedNode / 8);

    const bitIndex =
      zeroBasedNode % 8;

    const statusBit =
      (statusBytes[byteIndex] >> bitIndex) & 1;

    /*
     * Protocol:
     * 0 = device responding normally
     * 1 = missing or abnormal
     */
    if (statusBit === 0) {
      connectedNodes.push(node);
    }
  }

  console.log("");
  console.log("========================================");
  console.log("[STATUS] Controller device report");
  console.log(`[STATUS] Maximum node: ${maximumNode}`);
  console.log(
    `[STATUS] Responding nodes: ${
      connectedNodes.length > 0
        ? connectedNodes.join(", ")
        : "none"
    }`
  );
  console.log("========================================");

  if (mode === "status") {
    finish("Status query completed");
  }
}

async function handleAddressButtonEvent(frame) {
  const sourceNode = frame[7];
  const data0 = frame[8];
  const data1 = frame[9];

  if (
    frame[6] !== 0x64 ||
    data0 !== 0x00 ||
    data1 !== 0x16
  ) {
    return;
  }

  console.log("");
  console.log("========================================");
  console.log("[ADDRESS EVENT] Button event received");
  console.log(`[ADDRESS EVENT] Node byte: ${sourceNode}`);
  console.log(
    `[ADDRESS EVENT] HEX address: 0x${sourceNode
      .toString(16)
      .padStart(2, "0")}`
  );
  console.log("========================================");

  if (mode === "check") {
    console.log("");
    console.log(
      `[SUCCESS] AT730 current address appears to be ${sourceNode}`
    );

    await exitAddressMode();

    setTimeout(() => {
      finish(
        `Address check completed: node ${sourceNode}`
      );
    }, 500);

    return;
  }

  if (mode === "assign") {
    console.log("");
    console.log(
      `[ASSIGNMENT] AT730 button event was accepted`
    );

    console.log(
      `[ASSIGNMENT] Requested new address: ${requestedAddress}`
    );

    console.log(
      "[ASSIGNMENT] Do not trust the returned node byte as final verification."
    );

    console.log(
      "[ASSIGNMENT] Run check mode again and press the AT730 button."
    );

    await exitAddressMode();

    setTimeout(() => {
      finish(
        `Assignment command completed for address ${requestedAddress}`
      );
    }, 500);
  }
}

function processFrame(frame) {
  if (frame.length < 7) {
    return;
  }

  const declaredLength =
    frame.readUInt16LE(0);

  const messageType = frame[2];
  const command = frame[6];

  console.log("");
  console.log("----------------------------------------");
  console.log(`[RX] Frame length: ${declaredLength}`);
  console.log(
    `[RX] Message type: 0x${messageType
      .toString(16)
      .padStart(2, "0")}`
  );

  console.log(
    `[RX] Command: 0x${command
      .toString(16)
      .padStart(2, "0")}`
  );

  console.log(`[RX] HEX: ${frame.toString("hex")}`);
  console.log("----------------------------------------");

  if (messageType !== 0x60) {
    return;
  }

  if (command === 0x0c) {
    console.log(
      "[RX] 0x0C means command not executed."
    );
    return;
  }

  if (command === 0x09) {
    parseStatusFrame(frame);
    return;
  }

  handleAddressButtonEvent(frame).catch((error) => {
    console.error(
      `[ADDRESS EVENT ERROR] ${error.message}`
    );
  });
}

function processReceiveBuffer() {
  while (receiveBuffer.length >= 3) {
    const length =
      receiveBuffer.readUInt16LE(0);

    if (length < 7 || length > 4096) {
      console.warn(
        `[BUFFER] Invalid length ${length}; discarding one byte`
      );

      receiveBuffer =
        receiveBuffer.subarray(1);

      continue;
    }

    if (receiveBuffer.length < length) {
      return;
    }

    const frame = Buffer.from(
      receiveBuffer.subarray(0, length)
    );

    receiveBuffer =
      receiveBuffer.subarray(length);

    processFrame(frame);
  }
}

function validateArguments() {
  if (
    mode !== "status" &&
    mode !== "check" &&
    mode !== "assign"
  ) {
    console.error("");
    console.error("Usage:");
    console.error(
      "  node src\\at730-address-tool.js status"
    );
    console.error(
      "  node src\\at730-address-tool.js check"
    );
    console.error(
      "  node src\\at730-address-tool.js assign 13 --confirm"
    );

    process.exit(1);
  }

  if (mode === "assign") {
    if (
      !Number.isInteger(requestedAddress) ||
      requestedAddress < 1 ||
      requestedAddress > 200
    ) {
      console.error(
        "[ERROR] New address must be an integer from 1 to 200."
      );

      process.exit(1);
    }

    if (!confirmed) {
      console.error("");
      console.error(
        "[SAFETY] Assignment was not sent."
      );

      console.error(
        "[SAFETY] Confirm the address is unused, then add --confirm."
      );

      console.error("");
      console.error(
        `Command: node src\\at730-address-tool.js assign ${requestedAddress} --confirm`
      );

      process.exit(1);
    }
  }
}

async function beginOperation() {
  if (mode === "status") {
    await sendFrame(
      buildStatusFrame(),
      "Request all responding device addresses"
    );

    console.log(
      "[STATUS] Waiting for AT500 status response..."
    );

    responseTimer = setTimeout(() => {
      finish("No status response within 10 seconds");
    }, 10000);

    return;
  }

  if (mode === "check") {
    await sendFrame(
      buildCheckAddressFrame(),
      "Enter advanced node-address checking mode"
    );

    console.log("");
    console.log("========================================");
    console.log("[ACTION] Press the small side button");
    console.log("[ACTION] on the AT730 exactly once.");
    console.log("[ACTION] Do not press a chute/PTL button.");
    console.log("========================================");

    responseTimer = setTimeout(async () => {
      await exitAddressMode();
      finish(
        "No AT730 button response within 60 seconds"
      );
    }, 60000);

    return;
  }

  await sendFrame(
    buildAssignAddressFrame(requestedAddress),
    `Enter setup mode for new address ${requestedAddress}`
  );

  console.log("");
  console.log("========================================");
  console.log(
    `[DANGER] All devices are now in setup mode`
  );
  console.log(
    `[ACTION] Press only the AT730 side button once`
  );
  console.log(
    `[ACTION] Requested address: ${requestedAddress}`
  );
  console.log(
    "[ACTION] Nobody should press any chute button"
  );
  console.log("========================================");

  responseTimer = setTimeout(async () => {
    await exitAddressMode();
    finish(
      "No AT730 button response within 60 seconds"
    );
  }, 60000);
}

validateArguments();

console.log("");
console.log("========================================");
console.log("[AT730 ADDRESS TOOL]");
console.log(
  `[CONTROLLER] ${CONTROLLER_IP}:${CONTROLLER_PORT}`
);
console.log(`[LOCAL IP] ${LOCAL_IP}`);
console.log(`[MODE] ${mode}`);

if (mode === "assign") {
  console.log(
    `[NEW ADDRESS] ${requestedAddress} / 0x${requestedAddress
      .toString(16)
      .padStart(2, "0")}`
  );
}

console.log("========================================");

socket.setNoDelay(true);
socket.setKeepAlive(true, 5000);

socket.on("connect", () => {
  console.log("");
  console.log("[SOCKET] Connected");
  console.log(
    `[SOCKET] Local: ${socket.localAddress}:${socket.localPort}`
  );
  console.log(
    `[SOCKET] Remote: ${socket.remoteAddress}:${socket.remotePort}`
  );

  beginOperation().catch((error) => {
    console.error(
      `[OPERATION ERROR] ${error.message}`
    );

    finish("Operation failed");
  });
});

socket.on("data", (chunk) => {
  console.log("");
  console.log(
    `[TCP RX] ${chunk.length} byte(s): ${chunk.toString("hex")}`
  );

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

  finish("Socket error");
});

socket.on("close", (hadError) => {
  console.log(
    `[SOCKET] Closed. Error=${hadError}`
  );
});

process.on("SIGINT", async () => {
  console.log("");
  console.log("[TOOL] Ctrl+C received");

  if (
    mode === "check" ||
    mode === "assign"
  ) {
    await exitAddressMode();
  }

  finish("Stopped manually");
});

socket.connect({
  host: CONTROLLER_IP,
  port: CONTROLLER_PORT,
  localAddress: LOCAL_IP
});