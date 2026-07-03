const net = require("net");

const CONTROLLER_IP = "10.0.50.100";
const CONTROLLER_PORT = 4660;

// How long to wait for a scanner event.
const SCAN_TIMEOUT_MS = 60000;

// Most WBNs are numeric and reasonably long.
// This is temporary discovery logic, not the final protocol parser.
const WBN_PATTERN = /\d{8,30}/g;

const socket = new net.Socket();

let receiveBuffer = Buffer.alloc(0);
let finished = false;
let scanTimeout = null;

/**
 * Converts printable bytes to readable characters.
 * Non-printable bytes are represented with a dot.
 */
function toReadableAscii(buffer) {
  return [...buffer]
    .map((byte) => {
      if (byte >= 0x20 && byte <= 0x7e) {
        return String.fromCharCode(byte);
      }

      return ".";
    })
    .join("");
}

/**
 * Prints every byte with its array position.
 * This will help identify the exact WBN byte offset later.
 */
function printIndexedBytes(buffer) {
  console.log("\n[SCANNER] Indexed bytes:");

  for (let index = 0; index < buffer.length; index += 1) {
    const byte = buffer[index];

    const hex = byte
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();

    const printable =
      byte >= 0x20 && byte <= 0x7e
        ? String.fromCharCode(byte)
        : ".";

    console.log(
      `  Byte ${String(index).padStart(3, "0")}: ` +
      `0x${hex} | decimal ${String(byte).padStart(3, " ")} | ${printable}`
    );
  }
}

/**
 * Tries to interpret the buffer as an AT500 CCB frame.
 *
 * This is only informational. The scanner frame structure
 * has not yet been confirmed.
 */
function inspectPossibleCcbFrame(buffer) {
  if (buffer.length < 2) {
    return;
  }

  const declaredLength = buffer.readUInt16LE(0);

  console.log("\n[SCANNER] Possible CCB inspection:");
  console.log(`  Declared frame length: ${declaredLength}`);
  console.log(`  Currently received:    ${buffer.length} bytes`);

  if (declaredLength < 8 || declaredLength > 4096) {
    console.log(
      "  Result: first two bytes do not currently look like a normal CCB length."
    );
    return;
  }

  if (buffer.length < declaredLength) {
    console.log(
      `  Result: possible partial frame; waiting for ${
        declaredLength - buffer.length
      } more bytes.`
    );
    return;
  }

  const frame = buffer.subarray(0, declaredLength);

  console.log("  Result: complete possible CCB frame detected.");
  console.log(
    `  Message type: 0x${frame[2]
      .toString(16)
      .padStart(2, "0")
      .toUpperCase()}`
  );
  console.log(
    `  Sub-command:  0x${frame[6]
      .toString(16)
      .padStart(2, "0")
      .toUpperCase()}`
  );
  console.log(`  Node:         ${frame[7]}`);

  const payload = frame.subarray(8);

  console.log(`  Payload hex:  ${payload.toString("hex")}`);
  console.log(
    `  Payload ASCII: ${JSON.stringify(toReadableAscii(payload))}`
  );
}

/**
 * Search the accumulated bytes for a barcode-like numeric value.
 *
 * We search the whole accumulated buffer because TCP may split
 * one scanner message across multiple "data" events.
 */
function findWbnCandidates(buffer) {
  const ascii = buffer.toString("latin1");

  return ascii.match(WBN_PATTERN) || [];
}

/**
 * Close the socket after the test finishes.
 */
function finishTest(reason) {
  if (finished) {
    return;
  }

  finished = true;

  if (scanTimeout) {
    clearTimeout(scanTimeout);
    scanTimeout = null;
  }

  console.log(`\n[SCANNER] Finishing test: ${reason}`);

  if (!socket.destroyed) {
    socket.end();

    // Safety fallback in case the controller does not complete closure.
    setTimeout(() => {
      if (!socket.destroyed) {
        socket.destroy();
      }
    }, 500);
  }
}

socket.setNoDelay(true);
socket.setKeepAlive(true, 5000);

// Do not use an inactivity timeout.
// The scanner may remain idle until the operator scans.
socket.setTimeout(0);

socket.connect(CONTROLLER_PORT, CONTROLLER_IP, () => {
  console.log("==================================================");
  console.log("[SCANNER] Connected successfully to AT500");
  console.log(
    `[SCANNER] Controller: ${CONTROLLER_IP}:${CONTROLLER_PORT}`
  );
  console.log("[SCANNER] Scan exactly one barcode now.");
  console.log(
    `[SCANNER] Waiting for up to ${SCAN_TIMEOUT_MS / 1000} seconds...`
  );
  console.log("==================================================");

  scanTimeout = setTimeout(() => {
    console.error("\n[SCANNER] No barcode was detected before timeout.");

    if (receiveBuffer.length > 0) {
      console.error(
        "[SCANNER] Some bytes were received, but no numeric WBN was detected."
      );
      console.error(
        "[SCANNER] Accumulated hex:",
        receiveBuffer.toString("hex")
      );
      console.error(
        "[SCANNER] Accumulated ASCII:",
        JSON.stringify(toReadableAscii(receiveBuffer))
      );
    } else {
      console.error(
        "[SCANNER] The controller sent no bytes at all."
      );
    }

    finishTest("scan timeout");
  }, SCAN_TIMEOUT_MS);
});

socket.on("data", (chunk) => {
  console.log("\n==================================================");
  console.log(`[SCANNER] Received TCP chunk: ${chunk.length} bytes`);
  console.log("[SCANNER] Chunk hex:");
  console.log(chunk.toString("hex"));

  console.log("[SCANNER] Chunk ASCII:");
  console.log(JSON.stringify(toReadableAscii(chunk)));

  console.log("[SCANNER] Chunk byte array:");
  console.log([...chunk]);
  console.log("==================================================");

  // TCP can split a scanner frame into several chunks.
  receiveBuffer = Buffer.concat([
    receiveBuffer,
    chunk
  ]);

  console.log(
    `[SCANNER] Total accumulated bytes: ${receiveBuffer.length}`
  );

  inspectPossibleCcbFrame(receiveBuffer);
  printIndexedBytes(receiveBuffer);

  const candidates = findWbnCandidates(receiveBuffer);

  if (candidates.length === 0) {
    console.log(
      "\n[SCANNER] No numeric WBN candidate detected yet. Continuing to listen..."
    );
    return;
  }

  console.log("\n**************************************************");
  console.log("[SCANNER] WBN candidate(s) detected:");

  for (const candidate of candidates) {
    console.log(`  ${candidate}`);
  }

  const detectedWbn = candidates[0];

  console.log("\n[SCANNER] DETECTED WBN:");
  console.log(detectedWbn);
  console.log("**************************************************");

  finishTest(`WBN detected: ${detectedWbn}`);
});

socket.on("error", (error) => {
  console.error("\n[SCANNER] Socket error:");
  console.error(`  Code:    ${error.code}`);
  console.error(`  Message: ${error.message}`);

  finishTest("socket error");
});

socket.on("end", () => {
  console.log("\n[SCANNER] AT500 ended the connection.");
});

socket.on("close", () => {
  console.log("[SCANNER] TCP connection closed.");
});