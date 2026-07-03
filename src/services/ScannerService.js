"use strict";

const { EventEmitter } = require("events");
const at500Connection = require("./At500Connection");

const CONTROLLER_IP = process.env.SCANNER_CONTROLLER_IP || "10.0.50.100";
const CONTROLLER_PORT = Number(process.env.SCANNER_CONTROLLER_PORT || 4660);
const LOCAL_IP = process.env.SCANNER_LOCAL_IP || "10.0.50.10";
const SCANNER_NODE_LIST = String(process.env.SCANNER_NODE || "13,14")
  .split(",")
  .map((value) => Number(value.trim()))
  .filter((value) => Number.isInteger(value) && value >= 1 && value <= 250);
const ALLOWED_SCANNER_NODES = new Set(SCANNER_NODE_LIST);

const MESSAGE_TYPE = 0x60;
const SCANNER_EVENT_COMMAND = 0x06;
const COMMAND_NOT_EXECUTED = 0x0c;
const MAX_FRAME_LENGTH = 4096;
const ARM_DELAY_MS = 200;
const RECONNECT_DELAY_MS = 2000;
const DUPLICATE_WINDOW_MS = 750;
const SCANNER_CONTEXT = "     1";

class ScannerService extends EventEmitter {
  constructor() {
    super();

    this.connection = at500Connection;
    this.onAt500Connect = this.onAt500Connect.bind(this);
    this.onAt500Data = this.onAt500Data.bind(this);
    this.onAt500Error = this.onAt500Error.bind(this);
    this.onAt500Close = this.onAt500Close.bind(this);

    this.listenersAttached = false;
    this.running = false;
    this.connected = false;
    this.receiveBuffer = Buffer.alloc(0);
    this.armTimer = null;
    this.reconnectTimer = null;
    this.connectionNumber = 0;
    this.scanNumber = 0;
    this.lastBarcode = null;
    this.lastBarcodeAt = 0;
    this.scannedWbns = [];
  }

  getScannedWbns() {
    return [...this.scannedWbns];
  }

  clearHistory() {
    this.scannedWbns = [];
  }

  start() {
    if (this.running) {
      console.log("[SCANNER] Scanner service already running");
      return;
    }

    this.running = true;

    console.log("");
    console.log("==================================================");
    console.log(`[SCANNER] Starting RS232 scanner on AT500 nodes ${SCANNER_NODE_LIST.join(", ")}`);
    console.log(`[SCANNER] Controller: ${CONTROLLER_IP}:${CONTROLLER_PORT}`);
    console.log(`[SCANNER] Local IP: ${LOCAL_IP}`);
    console.log("==================================================");

    this.connect();
  }

  stop() {
    if (!this.running) {
      return;
    }

    this.running = false;
    this.connected = false;

    if (this.armTimer) {
      clearTimeout(this.armTimer);
      this.armTimer = null;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.listenersAttached) {
      this.connection.off("connect", this.onAt500Connect);
      this.connection.off("data", this.onAt500Data);
      this.connection.off("error", this.onAt500Error);
      this.connection.off("close", this.onAt500Close);
      this.listenersAttached = false;
    }

    console.log("[SCANNER] Scanner service stopped");
  }

  connect() {
    if (!this.running) {
      return;
    }

    if (this.connected) {
      return;
    }

    if (!this.listenersAttached) {
      this.connection.on("connect", this.onAt500Connect);
      this.connection.on("data", this.onAt500Data);
      this.connection.on("error", this.onAt500Error);
      this.connection.on("close", this.onAt500Close);
      this.listenersAttached = true;
    }

    this.connection.connect().catch((error) => {
      console.error(`[SCANNER] AT500 connection failed: ${error.code || "UNKNOWN"} - ${error.message}`);
    });
  }

  buildFrame(command, node, payload = Buffer.alloc(0)) {
    const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
    const length = 8 + data.length;

    return Buffer.concat([
      Buffer.from([
        length & 0xff,
        (length >> 8) & 0xff,
        MESSAGE_TYPE,
        0x00,
        0x00,
        0x00,
        command,
        node
      ]),
      data
    ]);
  }

  buildArmFrame(node) {
    const contextBuffer = Buffer.from(SCANNER_CONTEXT, "ascii");
    if (contextBuffer.length !== 6) {
      throw new Error("SCANNER_CONTEXT must contain exactly six ASCII bytes");
    }

    return this.buildFrame(
      0x00,
      node,
      Buffer.concat([contextBuffer, Buffer.from([0x00])])
    );
  }

  scheduleArm(reason, delayMs = ARM_DELAY_MS) {
    if (!this.running) {
      return;
    }

    if (this.armTimer) {
      clearTimeout(this.armTimer);
    }

    this.armTimer = setTimeout(() => {
      this.armTimer = null;
      this.armScanner(reason).catch((error) => {
        console.error(`[SCANNER] Could not arm scanner nodes ${SCANNER_NODE_LIST.join(", ")}: ${error.message}`);
      });
    }, delayMs);
  }

  async armScanner(reason) {
    if (!this.running || !this.connected) {
      return;
    }

    console.log("");
    console.log(`[SCANNER TX] Arming scanner nodes ${SCANNER_NODE_LIST.join(", ")} (${reason})`);

    for (const node of SCANNER_NODE_LIST) {
      const packet = this.buildArmFrame(node);
      console.log(`[SCANNER TX] Arming node ${node}`);
      console.log(`[SCANNER TX] HEX: ${packet.toString("hex")}`);
      await this.writePacket(packet);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    console.log("[SCANNER] READY FOR BARCODE");
  }

  writePacket(packet) {
    return this.connection.sendFrame(packet);
  }

  onAt500Connect() {
    this.connected = true;
    this.connectionNumber += 1;
    this.receiveBuffer = Buffer.alloc(0);

    const socket = this.connection.socket;
    const localAddr = socket ? `${socket.localAddress}:${socket.localPort}` : "unknown";
    const remoteAddr = socket ? `${socket.remoteAddress}:${socket.remotePort}` : "unknown";

    console.log("");
    console.log("==================================================");
    console.log(`[SCANNER] Connected session #${this.connectionNumber}`);
    console.log(`[SCANNER] Local: ${localAddr}`);
    console.log(`[SCANNER] Remote: ${remoteAddr}`);
    console.log("==================================================");

    this.scheduleArm("initial connection", 300);
    this.emit("connected", { connectionNumber: this.connectionNumber });
  }

  onAt500Data(chunk) {
    this.receiveBuffer = Buffer.concat([this.receiveBuffer, chunk]);
    this.processReceiveBuffer();
  }

  onAt500Error(error) {
    this.connected = false;
    console.error(`[SCANNER ERROR] ${error.code || "UNKNOWN"}: ${error.message}`);
    this.emit("error", {
      code: error.code || "UNKNOWN",
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }

  onAt500Close(hadError) {
    this.connected = false;
    this.receiveBuffer = Buffer.alloc(0);
    console.log(`[SCANNER] AT500 connection closed (hadError=${hadError})`);
  }

  processReceiveBuffer() {
    while (this.receiveBuffer.length >= 3) {
      const frameLength = this.receiveBuffer.readUInt16LE(0);
      const validLength = frameLength >= 8 && frameLength <= MAX_FRAME_LENGTH;
      const validType = this.receiveBuffer[2] === MESSAGE_TYPE;

      if (!validLength || !validType) {
        console.warn(
          `[SCANNER] Invalid header, dropping byte 0x${this.receiveBuffer[0].toString(16).padStart(2, "0")}`
        );
        this.receiveBuffer = this.receiveBuffer.subarray(1);
        continue;
      }

      if (this.receiveBuffer.length < frameLength) {
        return;
      }

      const frame = Buffer.from(this.receiveBuffer.subarray(0, frameLength));
      this.receiveBuffer = this.receiveBuffer.subarray(frameLength);
      this.processFrame(frame);
    }
  }

  processFrame(frame) {
    if (frame.length < 8) {
      return;
    }

    const messageType = frame[2];
    const command = frame[6];
    const sourceNode = frame[7];
    const payload = frame.subarray(8);

    if (messageType !== MESSAGE_TYPE) {
      return;
    }

    if (command === COMMAND_NOT_EXECUTED) {
      console.warn(`[SCANNER] Node ${sourceNode} did not execute previous command`);
      this.scheduleArm("command not executed");
      return;
    }

    if (command !== SCANNER_EVENT_COMMAND) {
      return;
    }

    if (!ALLOWED_SCANNER_NODES.has(sourceNode)) {
      console.warn(`[SCANNER] Ignoring event from unsupported scanner node ${sourceNode}. Allowed nodes: ${SCANNER_NODE_LIST.join(", ")}`);
      return;
    }

    const barcode = this.extractBarcode(payload);

    if (!barcode) {
      this.scheduleArm("empty input event");
      return;
    }

    // Normalize WBN to Delhivery format
    const normalizedWbn = this.normalizeWbn(barcode);
    if (!normalizedWbn) {
      console.warn(`[SCANNER] Normalized WBN is invalid, rejecting scan`);
      this.scheduleArm("invalid wbn format");
      return;
    }

    const now = Date.now();
    if (normalizedWbn === this.lastBarcode && now - this.lastBarcodeAt < DUPLICATE_WINDOW_MS) {
      console.log(`[SCANNER] Duplicate scan ignored: ${normalizedWbn}`);
      this.scheduleArm("duplicate input");
      return;
    }

    this.lastBarcode = normalizedWbn;
    this.lastBarcodeAt = now;
    this.scanNumber += 1;

    const event = {
      scanNumber: this.scanNumber,
      wbn: normalizedWbn,
      sourceNode,
      timestamp: new Date().toISOString(),
      rawHex: frame.toString("hex")
    };

    this.scannedWbns.push({
      number: this.scanNumber,
      wbn: normalizedWbn,
      timestamp: event.timestamp
    });

    console.log("");
    console.log("==================================================");
    console.log(`[SCANNER] Scan #${event.scanNumber}`);
    console.log(`[SCANNER] WBN: ${event.wbn}`);
    console.log(`[SCANNER] Source node: ${event.sourceNode}`);
    console.log(`[SCANNER] Time: ${event.timestamp}`);
    console.log("==================================================");

    this.emit("barcode", event);
    this.scheduleArm(`scan #${event.scanNumber} completed`);
  }

  extractBarcode(payload) {
    if (!Buffer.isBuffer(payload) || payload.length === 0) {
      return null;
    }

    if (payload.length === 1 && payload[0] === 0x00) {
      return null;
    }

    const separatorIndex = payload.indexOf(0x00);
    const barcodeBytes = separatorIndex !== -1
      ? payload.subarray(separatorIndex + 1)
      : payload.length > 7
        ? payload.subarray(7)
        : payload;

    const barcode = barcodeBytes
      .toString("ascii")
      .replace(/[\0\r\n]/g, "")
      .trim();

    if (!barcode) {
      return null;
    }

    if (barcode.length > 128 || !/^[\x20-\x7e]+$/.test(barcode)) {
      console.warn(`[SCANNER] Rejected non-printable barcode: ${JSON.stringify(barcode)}`);
      return null;
    }

    return barcode;
  }

  /**
   * Normalize WBN to match Delhivery expected format
   * Regex: /^S?[0-9]{11,16}$|^[A-Z]{2}\d{9}[A-Z]{2}$|^1[0-9]{27}$|^\d{20}00\d{12}$|^[A-Z]{2}\d{10}$/
   */
  normalizeWbn(rawWbn) {
    const DELHIVERY_WBN_REGEX = /^S?[0-9]{11,16}$|^[A-Z]{2}\d{9}[A-Z]{2}$|^1[0-9]{27}$|^\d{20}00\d{12}$|^[A-Z]{2}\d{10}$/;
    
    if (!rawWbn) return null;
    
    // Remove all whitespace and control characters
    let normalized = String(rawWbn)
      .replace(/[\s\u00A0\u200B\u200C\u200D\uFEFF]/g, "")
      .trim()
      .toUpperCase();
    
    console.log(`[SCANNER] Raw barcode: "${rawWbn}" → Normalized: "${normalized}"`);
    
    // Check if it matches the regex
    if (DELHIVERY_WBN_REGEX.test(normalized)) {
      console.log(`[SCANNER] ✅ WBN format valid: ${normalized}`);
      return normalized;
    } else {
      console.warn(`[SCANNER] ❌ WBN format invalid: ${normalized} (doesn't match Delhivery regex)`);
      return null;
    }
  }

  scheduleReconnect() {
    if (!this.running || this.reconnectTimer) {
      return;
    }

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, RECONNECT_DELAY_MS);
  }
}

module.exports = ScannerService;
