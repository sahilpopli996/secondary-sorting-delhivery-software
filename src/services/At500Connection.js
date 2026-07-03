"use strict";

const net = require("net");
const { EventEmitter } = require("events");

const CONTROLLER_IP = process.env.CONTROLLER_IP || process.env.SCANNER_CONTROLLER_IP || "10.0.50.100";
const CONTROLLER_PORT = Number(process.env.CONTROLLER_PORT || process.env.SCANNER_CONTROLLER_PORT || 4660);
const LOCAL_IP = process.env.PTL_LOCAL_IP || process.env.SCANNER_LOCAL_IP || "10.0.50.10";
const RECONNECT_DELAY_MS = Number(process.env.AT500_RECONNECT_DELAY_MS || 2000);

class At500Connection extends EventEmitter {
  constructor() {
    super();
    this.socket = null;
    this.connected = false;
    this.isConnecting = false;
    this.connectPromise = null;
    this.queue = [];
    this.writing = false;
    this.shouldReconnect = true;

    // Ensure At500Connection errors are always handled internally.
    // External code can still attach its own error listeners.
    this.on("error", () => {});
  }

  async connect() {
    if (this.connected) {
      return;
    }

    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.isConnecting = true;

    this.connectPromise = new Promise((resolve, reject) => {
      this.socket = new net.Socket();
      this.socket.setNoDelay(true);
      this.socket.setKeepAlive(true, 5000);
      this.socket.setTimeout(0);

      this.socket.once("connect", () => {
        this.isConnecting = false;
        this.connected = true;
        this.connectPromise = null;
        this.emit("connect");
        this._processQueue();
        resolve();
      });

      this.socket.on("data", (chunk) => {
        this.emit("data", chunk);
      });

      this.socket.once("error", (error) => {
        if (this.isConnecting && this.connectPromise) {
          this.isConnecting = false;
          this.connectPromise = null;
          reject(error);
        }
        this.emit("error", error);
      });

      this.socket.once("close", (hadError) => {
        this.connected = false;
        this.isConnecting = false;
        this.connectPromise = null;
        const socket = this.socket;
        this.socket = null;
        this.emit("close", hadError, socket);

        if (this.shouldReconnect) {
          setTimeout(() => this.connect().catch(() => {}), RECONNECT_DELAY_MS);
        }
      });

      this.socket.connect({
        host: CONTROLLER_IP,
        port: CONTROLLER_PORT,
        localAddress: LOCAL_IP
      });
    });

    return this.connectPromise;
  }

  close() {
    this.shouldReconnect = false;
    if (this.socket && !this.socket.destroyed) {
      this.socket.destroy();
    }
    this.socket = null;
    this.connected = false;
    this.isConnecting = false;
    this.connectPromise = null;
  }

  async sendFrame(frame) {
    return new Promise((resolve, reject) => {
      this.queue.push({ frame, resolve, reject });
      this._processQueue();
    });
  }

  _processQueue() {
    if (this.writing || this.queue.length === 0) {
      return;
    }

    if (!this.connected || !this.socket) {
      this.connect().catch((err) => {
        while (this.queue.length > 0) {
          const item = this.queue.shift();
          item.reject(err);
        }
      });
      return;
    }

    const item = this.queue.shift();
    this.writing = true;

    this.socket.write(item.frame, (error) => {
      this.writing = false;
      if (error) {
        item.reject(error);
      } else {
        item.resolve();
      }
      setImmediate(() => this._processQueue());
    });
  }
}

module.exports = new At500Connection();
