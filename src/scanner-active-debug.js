const net = require("net");
const EventEmitter = require("events");

const DEFAULT_CONFIG = {
  controllerIp: "10.0.50.100",
  controllerPort: 4660,
  localIp: "10.0.50.10",

  messageType: 0x60,
  masterNode: 1,

  scannerSubCommand: 0x06,
  acknowledgementSubCommand: 0x0c,

  reconnectDelayMs: 1000,
  connectTimeoutMs: 5000,
  maximumFrameLength: 4096
};

class ScannerInputService extends EventEmitter {
  constructor(options = {}) {
    super();

    this.config = {
      ...DEFAULT_CONFIG,
      ...options
    };

    this.socket = null;
    this.receiveBuffer = Buffer.alloc(0);

    this.running = false;
    this.connecting = false;
    this.readyForScan = false;
    this.barcodeReceivedInSession = false;

    this.connectionNumber = 0;
    this.reconnectTimer = null;
    this.connectTimer = null;

    this.scannedWbns = [];
  }

  /**
   * Start listening for scanner input.
   */
  start() {
    if (this.running) {
      console.log(
        "[SCANNER] Input service is already running"
      );
      return;
    }

    this.running = true;

    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      "[SCANNER] Starting input service"
    );
    console.log(
      "[SCANNER] Controller: " +
      this.config.controllerIp +
      ":" +
      this.config.controllerPort
    );
    console.log(
      "[SCANNER] Local IP: " +
      this.config.localIp
    );
    console.log(
      "[SCANNER] Master node: " +
      this.config.masterNode
    );
    console.log(
      "========================================"
    );

    this.connect();
  }

  /**
   * Stop listening and close the current connection.
   */
  stop() {
    console.log("");
    console.log(
      "[SCANNER] Stopping input service"
    );

    this.running = false;
    this.connecting = false;
    this.readyForScan = false;

    this.clearReconnectTimer();
    this.clearConnectTimer();

    if (
      this.socket &&
      !this.socket.destroyed
    ) {
      this.socket.destroy();
    }

    this.socket = null;
    this.receiveBuffer = Buffer.alloc(0);
  }

  /**
   * Return a copy of the current scan history.
   */
  getScannedWbns() {
    return this.scannedWbns.map(
      function (record) {
        return {
          ...record
        };
      }
    );
  }

  /**
   * Open one TCP session.
   *
   * The current hardware behaviour is one scanner
   * frame per connection. After one WBN is received,
   * this connection is closed and a new one is created.
   */
  connect() {
    if (
      !this.running ||
      this.connecting
    ) {
      return;
    }

    if (
      this.socket &&
      !this.socket.destroyed
    ) {
      return;
    }

    this.connecting = true;
    this.readyForScan = false;
    this.barcodeReceivedInSession = false;
    this.receiveBuffer = Buffer.alloc(0);

    this.connectionNumber += 1;

    const sessionNumber =
      this.connectionNumber;

    const socket = new net.Socket();

    this.socket = socket;

    socket.setNoDelay(true);
    socket.setKeepAlive(true, 10000);
    socket.setTimeout(0);

    console.log("");
    console.log(
      "[SCANNER] Connecting session #" +
      sessionNumber
    );

    socket.on(
      "connect",
      async () => {
        this.clearConnectTimer();

        if (!this.running) {
          socket.destroy();
          return;
        }

        this.connecting = false;

        console.log("");
        console.log(
          "========================================"
        );
        console.log(
          "[SCANNER] Session #" +
          sessionNumber +
          " connected"
        );
        console.log(
          "[SCANNER] Remote: " +
          socket.remoteAddress +
          ":" +
          socket.remotePort
        );
        console.log(
          "[SCANNER] Local: " +
          socket.localAddress +
          ":" +
          socket.localPort
        );
        console.log(
          "========================================"
        );

        this.emit("connected", {
          sessionNumber:
            sessionNumber,
          localAddress:
            socket.localAddress,
          localPort:
            socket.localPort
        });

        try {
          await this.activateMasterNode(
            socket
          );

          if (
            !this.running ||
            socket.destroyed
          ) {
            return;
          }

          this.readyForScan = true;

          console.log("");
          console.log(
            "========================================"
          );
          console.log(
            "[SCANNER] READY FOR WBN #" +
            (this.scannedWbns.length + 1)
          );
          console.log(
            "[SCANNER] Scan a barcode now"
          );
          console.log(
            "========================================"
          );

          this.emit("ready", {
            sessionNumber:
              sessionNumber,
            nextScanNumber:
              this.scannedWbns.length + 1
          });
        } catch (error) {
          this.handleServiceError(
            "ACTIVATION_FAILED",
            error
          );

          socket.destroy();
        }
      }
    );

    socket.on(
      "data",
      (chunk) => {
        if (!this.running) {
          return;
        }

        console.log("");
        console.log(
          "[SCANNER RX] TCP chunk: " +
          chunk.length +
          " bytes"
        );
        console.log(
          "[SCANNER RX] HEX: " +
          chunk.toString("hex")
        );

        this.receiveBuffer =
          Buffer.concat([
            this.receiveBuffer,
            chunk
          ]);

        this.processReceiveBuffer(
          socket,
          sessionNumber
        );
      }
    );

    socket.on(
      "error",
      (error) => {
        this.clearConnectTimer();

        if (!this.running) {
          return;
        }

        this.handleServiceError(
          error.code || "SOCKET_ERROR",
          error
        );
      }
    );

    socket.on(
      "end",
      () => {
        console.log(
          "[SCANNER] AT500 ended session #" +
          sessionNumber
        );
      }
    );

    socket.on(
      "close",
      (hadError) => {
        this.clearConnectTimer();

        console.log(
          "[SCANNER] Session #" +
          sessionNumber +
          " closed. Error=" +
          hadError
        );

        if (this.socket === socket) {
          this.socket = null;
        }

        this.connecting = false;
        this.readyForScan = false;
        this.receiveBuffer =
          Buffer.alloc(0);

        this.emit("disconnected", {
          sessionNumber:
            sessionNumber,
          hadError:
            hadError
        });

        if (this.running) {
          this.scheduleReconnect();
        }
      }
    );

    this.connectTimer = setTimeout(
      () => {
        if (
          this.running &&
          !socket.destroyed &&
          !socket.remoteAddress
        ) {
          const error =
            new Error(
              "AT500 connection timed out"
            );

          error.code =
            "CONNECT_TIMEOUT";

          this.handleServiceError(
            error.code,
            error
          );

          socket.destroy();
        }
      },
      this.config.connectTimeoutMs
    );

    socket.connect({
      host:
        this.config.controllerIp,
      port:
        this.config.controllerPort,
      localAddress:
        this.config.localIp
    });
  }

  /**
   * Activate scanner master node 1.
   */
  async activateMasterNode(socket) {
    const colorPacket =
      this.buildCcb(
        0x1f,
        this.config.masterNode,
        Buffer.from([
          0x00,
          0x01
        ])
      );

    const displayPacket =
      this.buildDisplayPacket(
        this.config.masterNode,
        "1"
      );

    const ledPacket =
      this.buildCcb(
        0x02,
        this.config.masterNode
      );

    console.log("");
    console.log(
      "[SCANNER] Activating master node " +
      this.config.masterNode
    );

    await this.sendPacket(
      socket,
      colorPacket,
      "Set master node 1 to green"
    );

    await this.delay(500);

    await this.sendPacket(
      socket,
      displayPacket,
      'Display "1" on master node 1'
    );

    await this.delay(500);

    await this.sendPacket(
      socket,
      ledPacket,
      "Turn master node 1 LED on"
    );

    await this.delay(1000);

    console.log(
      "[SCANNER] Master-node activation complete"
    );
  }

  /**
   * Build an AT500 CCB frame.
   */
  buildCcb(
    subCommand,
    node,
    data = Buffer.alloc(0)
  ) {
    const payload =
      Buffer.isBuffer(data)
        ? data
        : Buffer.from(data || []);

    const totalLength =
      8 + payload.length;

    const header = Buffer.from([
      totalLength & 0xff,
      (totalLength >> 8) & 0xff,
      this.config.messageType,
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
   * Build six-character display packet.
   */
  buildDisplayPacket(
    node,
    text
  ) {
    const displayText =
      String(text)
        .slice(-6)
        .padStart(6, " ");

    return this.buildCcb(
      0x00,
      node,
      Buffer.concat([
        Buffer.from(
          displayText,
          "ascii"
        ),
        Buffer.from([
          0x00
        ])
      ])
    );
  }

  /**
   * Send one command through the active socket.
   */
  sendPacket(
    socket,
    packet,
    description
  ) {
    return new Promise(
      function (resolve, reject) {
        if (
          !socket ||
          socket.destroyed
        ) {
          reject(
            new Error(
              "Scanner socket is closed"
            )
          );
          return;
        }

        console.log("");
        console.log(
          "[SCANNER TX] " +
          description
        );
        console.log(
          "[SCANNER TX] HEX: " +
          packet.toString("hex")
        );

        socket.write(
          packet,
          function (error) {
            if (error) {
              reject(error);
              return;
            }

            console.log(
              "[SCANNER TX] Sent"
            );
            resolve();
          }
        );
      }
    );
  }

  /**
   * Process receive stream buffer.
   */
  processReceiveBuffer(
    socket,
    sessionNumber
  ) {
    while (
      this.receiveBuffer.length >= 2 &&
      this.running
    ) {
      const frameLength =
        this.receiveBuffer
          .readUInt16LE(0);

      if (
        frameLength < 8 ||
        frameLength >
          this.config.maximumFrameLength
      ) {
        console.error(
          "[SCANNER RX] Invalid frame length: " +
          frameLength
        );

        this.receiveBuffer =
          this.receiveBuffer
            .subarray(1);
        continue;
      }

      if (
        this.receiveBuffer.length <
        frameLength
      ) {
        console.log(
          "[SCANNER RX] Partial frame: have=" +
          this.receiveBuffer.length +
          ", need=" +
          frameLength
        );
        return;
      }

      const frame = Buffer.from(
        this.receiveBuffer.subarray(
          0,
          frameLength
        )
      );

      this.receiveBuffer =
        this.receiveBuffer.subarray(
          frameLength
        );

      this.processFrame(
        socket,
        frame,
        sessionNumber
      );
    }
  }

  /**
   * Process one complete AT500 frame.
   */
  processFrame(
    socket,
    frame,
    sessionNumber
  ) {
    if (frame.length < 8) {
      return;
    }

    const declaredLength =
      frame.readUInt16LE(0);

    const messageType =
      frame[2];

    const subCommand =
      frame[6];

    const sourceNode =
      frame[7];

    console.log("");
    console.log(
      "[SCANNER FRAME] HEX: " +
      frame.toString("hex")
    );
    console.log(
      "[SCANNER FRAME] length=" +
      declaredLength +
      ", type=0x" +
      messageType
        .toString(16)
        .padStart(2, "0") +
      ", command=0x" +
      subCommand
        .toString(16)
        .padStart(2, "0") +
      ", node=" +
      sourceNode
    );

    if (
      declaredLength !==
      frame.length
    ) {
      console.error(
        "[SCANNER FRAME] Length mismatch"
      );
      return;
    }

    if (
      messageType !==
      this.config.messageType
    ) {
      console.log(
        "[SCANNER FRAME] Ignored message type"
      );
      return;
    }

    if (
      subCommand ===
      this.config
        .acknowledgementSubCommand
    ) {
      console.log(
        "[SCANNER FRAME] Acknowledgement from node " +
        sourceNode
      );
      return;
    }

    if (
      subCommand !==
        this.config
          .scannerSubCommand ||
      sourceNode !==
        this.config.masterNode
    ) {
      console.log(
        "[SCANNER FRAME] Not a scanner-input frame"
      );
      return;
    }

    const wbn =
      this.extractWbn(frame);

    if (!wbn) {
      console.error(
        "[SCANNER] Scanner frame received, but WBN extraction failed"
      );
      return;
    }

    if (
      this.barcodeReceivedInSession
    ) {
      console.log(
        "[SCANNER] Duplicate frame ignored in current session"
      );
      return;
    }

    this.barcodeReceivedInSession =
      true;

    this.readyForScan = false;

    const record = {
      scanNumber:
        this.scannedWbns.length + 1,
      wbn:
        wbn,
      scannedAt:
        new Date().toISOString(),
      sessionNumber:
        sessionNumber,
      sourceNode:
        sourceNode,
      rawFrameHex:
        frame.toString("hex")
    };

    this.scannedWbns.push(
      record
    );

    console.log("");
    console.log(
      "***************************************"
    );
    console.log(
      "[SCANNER] WBN RECEIVED"
    );
    console.log(
      "[SCANNER] Scan #: " +
      record.scanNumber
    );
    console.log(
      "[SCANNER] WBN: " +
      record.wbn
    );
    console.log(
      "[SCANNER] Session: " +
      record.sessionNumber
    );
    console.log(
      "***************************************"
    );

    this.emit(
      "barcode",
      {
        ...record
      }
    );

    console.log(
      "[SCANNER] Closing current one-scan session"
    );

    setTimeout(
      function () {
        if (!socket.destroyed) {
          socket.end();

          setTimeout(
            function () {
              if (
                !socket.destroyed
              ) {
                socket.destroy();
              }
            },
            500
          );
        }
      },
      100
    );
  }

  /**
   * Extract WBN from scanner frame.
   */
  extractWbn(frame) {
    const payload =
      frame.subarray(8);

    const separatorIndex =
      payload.indexOf(0x00);

    if (
      separatorIndex === -1
    ) {
      return null;
    }

    const rawBarcode =
      payload
        .subarray(
          separatorIndex + 1
        )
        .toString("ascii");

    console.log(
      "[SCANNER] Raw barcode: " +
      JSON.stringify(rawBarcode)
    );

    const wbn =
      rawBarcode
        .replace(/\0/g, "")
        .replace(/\r/g, "")
        .replace(/\n/g, "")
        .trim();

    if (
      !/^[A-Za-z0-9_-]{6,60}$/
        .test(wbn)
    ) {
      return null;
    }

    return wbn;
  }

  /**
   * Reconnect scheduling.
   */
  scheduleReconnect() {
    if (
      !this.running ||
      this.reconnectTimer
    ) {
      return;
    }

    console.log(
      "[SCANNER] Reconnecting for next WBN in " +
      this.config.reconnectDelayMs +
      "ms"
    );

    this.reconnectTimer =
      setTimeout(
        () => {
          this.reconnectTimer =
            null;
          this.connect();
        },
        this.config.reconnectDelayMs
      );
  }

  clearReconnectTimer() {
    if (
      this.reconnectTimer
    ) {
      clearTimeout(
        this.reconnectTimer
      );
      this.reconnectTimer =
        null;
    }
  }

  clearConnectTimer() {
    if (
      this.connectTimer
    ) {
      clearTimeout(
        this.connectTimer
      );
      this.connectTimer =
        null;
    }
  }

  delay(milliseconds) {
    return new Promise(
      function (resolve) {
        setTimeout(
          resolve,
          milliseconds
        );
      }
    );
  }

  handleServiceError(
    code,
    error
  ) {
    console.error("");
    console.error(
      "[SCANNER ERROR] " +
      code +
      ": " +
      error.message
    );

    this.emit(
      "scannerError",
      {
        code:
          code,
        message:
          error.message,
        timestamp:
          new Date().toISOString()
      }
    );
  }
}

/**
 * Standalone Execution Block
 */
if (require.main === module) {
  const scanner = new ScannerInputService();

  scanner.on(
    "barcode",
    function (record) {
      console.log("");
      console.log(
        "[APP] Barcode event received: " +
        record.wbn
      );
    }
  );

  scanner.on(
    "scannerError",
    function (error) {
      console.error(
        "[APP] Scanner error:",
        error
      );
    }
  );

  scanner.start();

  process.on(
    "SIGINT",
    function () {
      console.log("");
      console.log(
        "========================================"
      );
      console.log(
        "ALL WBNS RECEIVED:"
      );

      const history =
        scanner.getScannedWbns();

      if (
        history.length === 0
      ) {
        console.log(
          "No WBNs were received"
        );
      } else {
        history.forEach(
          function (record) {
            console.log(
              record.scanNumber +
              ". " +
              record.wbn +
              " | " +
              record.scannedAt
            );
          }
        );
      }
      console.log(
        "========================================"
      );

      scanner.stop();

      setTimeout(
        function () {
          process.exit(0);
        },
        250
      );
    }
  );
}

module.exports = ScannerInputService;