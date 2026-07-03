const at500Connection = require("./At500Connection");

const MESSAGE_TYPE = 0x60;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 500;

const SCANNER_PTL_NODE_OFFSET = Object.freeze({
  13: 0,
  14: 5
});

function chuteIdToNodeNumber(chuteId, scannerNode = null) {
  const trimmed = String(chuteId ?? "").trim();
  if (!/^[0-9]+$/.test(trimmed)) {
    throw new Error("Invalid chute ID: " + chuteId);
  }

  const chuteNumber = Number.parseInt(trimmed, 10);
  if (chuteNumber < 1) {
    throw new Error("Invalid chute ID: " + chuteId);
  }

  let nodeNumber;
  if (scannerNode !== null && scannerNode !== undefined) {
    const offset = SCANNER_PTL_NODE_OFFSET[scannerNode];
    if (offset === undefined) {
      throw new Error(`Unsupported scanner sourceNode: ${scannerNode}`);
    }
    nodeNumber = offset + chuteNumber;
  } else {
    nodeNumber = chuteNumber;
  }

  if (nodeNumber < 1 || nodeNumber > 250) {
    throw new Error("PTL node is outside valid range: " + nodeNumber);
  }

  return nodeNumber;
}

function buildCcb(subCommand, node, data = Buffer.alloc(0)) {
  const payload = Buffer.isBuffer(data) ? data : Buffer.from(data);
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

  return Buffer.concat([header, payload]);
}

function buildDisplayPacket(node, text) {
  const displayText = String(text ?? "")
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

function buildLedOffPacket(node) {
  return buildCcb(0x03, node);
}

const LED_STATE = Object.freeze({
  OFF: 0x00,
  SOLID: 0x01,
  BLINK_2_SECONDS: 0x02,
  BLINK_1_SECOND: 0x03,
  BLINK_500_MS: 0x04,
  BLINK_250_MS: 0x05
});

function buildLedStatePacket(node, state) {
  if (!Object.values(LED_STATE).includes(state)) {
    throw new Error(`Invalid LED state: ${state}`);
  }

  return buildCcb(
    0x1f,
    node,
    Buffer.from([
      0x04,
      state
    ])
  );
}

async function deactivatePtlChute(chuteId, scannerNode = null) {
  const startTime = Date.now();

  try {
    const nodeNumber = chuteIdToNodeNumber(chuteId, scannerNode);
    const clearPacket = buildCcb(0x01, nodeNumber);

    await at500Connection.connect();
    console.log(`[PTL-DEACTIVATE] Turning off node ${nodeNumber}...`);
    await at500Connection.sendFrame(clearPacket);

    const elapsedTime = Date.now() - startTime;
    console.log(`[PTL-DEACTIVATE] ✅ Node ${nodeNumber} turned off in ${elapsedTime}ms`);
    return {
      success: true,
      chuteId: String(chuteId),
      nodeNumber,
      elapsedTime
    };
  } catch (error) {
    console.log(`[PTL-DEACTIVATE] ⚠️ Warning: Could not deactivate chute ${chuteId}: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function activatePtlChute(chuteId, displayValue, lightColor = "green", scannerNode = null) {
  const startTime = Date.now();
  const nodeNumber = chuteIdToNodeNumber(chuteId, scannerNode);

  const normalizedColor = String(lightColor || "green").toLowerCase().trim();
  const colorCode = normalizedColor === "green" ? 0x01 : 0x02;

  const packets = [
    { data: buildCcb(0x01, nodeNumber), desc: `Clear node ${nodeNumber}` },
    { data: buildCcb(0x1f, nodeNumber, Buffer.from([0x00, colorCode])), desc: `Set color to ${normalizedColor} (0x${colorCode.toString(16).padStart(2, "0")})` },
    { data: buildDisplayPacket(nodeNumber, displayValue), desc: `Display "${displayValue}" on node ${nodeNumber}` },
    { data: buildLedStatePacket(nodeNumber, LED_STATE.SOLID), desc: `Force PTL node ${nodeNumber} to solid normal light` }
  ];

  try {
    await at500Connection.connect();

    for (const packet of packets) {
      console.log(`[PTL] Sending: ${packet.desc}`);
      console.log(`[PTL]   Hex: ${packet.data.toString("hex")}`);
      await at500Connection.sendFrame(packet.data);
      await new Promise((r) => setTimeout(r, 50));
    }

    const elapsedTime = Date.now() - startTime;
    console.log(`[PTL] ✅ Activation complete in ${elapsedTime}ms`);
    return {
      success: true,
      chuteId: String(chuteId),
      nodeNumber,
      displayValue: String(displayValue),
      lightColor: normalizedColor,
      elapsedTime,
      message: `PTL activated: Node ${nodeNumber}, Display: "${displayValue}", Color: ${normalizedColor}`
    };
  } catch (error) {
    if (!error.code) {
      error.code = "HARDWARE_ERROR";
    }
    throw error;
  }
}

async function activatePtlChuteWithRetry(chuteId, displayValue, lightColor = "green", scannerNode = null, attemptNum = 1) {
  try {
    return await activatePtlChute(chuteId, displayValue, lightColor, scannerNode);
  } catch (error) {
    if (attemptNum < MAX_RETRIES && (error.code === "ECONNREFUSED" || error.code === "HARDWARE_TIMEOUT" || error.code === "HARDWARE_CLOSE")) {
      const delayMs = RETRY_DELAY_MS * attemptNum;
      console.log(`[PTL] Connection failed (attempt ${attemptNum}), retrying in ${delayMs}ms...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return activatePtlChuteWithRetry(chuteId, displayValue, lightColor, scannerNode, attemptNum + 1);
    }
    throw error;
  }
}

module.exports = {
  activatePtlChute: activatePtlChuteWithRetry,
  deactivatePtlChute,
  chuteIdToNodeNumber
};
