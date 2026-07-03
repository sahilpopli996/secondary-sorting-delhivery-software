const net = require('net');

/**
 * WTagTest Client
 * Communicates with external wtagtest software via TCP socket
 * Sends formatted chute_id and triggers "Turn On" action
 */
class WTagTestClient {
  constructor(ip = '10.0.50.100', port = 9002, timeout = 5000) {
    this.ip = ip;
    this.port = port;
    this.timeout = timeout; // milliseconds before connection times out
    this.enabled = true;
  }

  /**
   * Format chute_id into wtagtest Node format
   * Example: "0023" becomes "0023-0023"
   * @param {string|number} chuteId - Raw chute ID (e.g., "0023" or 23)
   * @returns {string} Formatted node value (e.g., "0023-0023")
   */
  formatChuteId(chuteId) {
    const padded = String(chuteId).padStart(4, '0');
    return `${padded}-${padded}`;
  }

  formatChuteIdD(chuteId) {
    const raw = String(chuteId || '').trim();
    if (raw === '') return null;

    const numeric = raw.replace(/^D/i, '');
    const padded = numeric.padStart(3, '0');
    return `D${padded}`;
  }

  /**
   * Send chute_id command to wtagtest
   * This is the core function that creates a TCP connection and sends the formatted node value
   * @param {string|number} chuteId - Raw chute ID
   * @returns {Promise<{success: boolean, message: string, nodeValue: string}>}
   */
  async sendChuteCommand(chuteId) {
    if (!this.enabled) {
      console.warn('⚠️  wtagtest client is disabled, skipping send');
      return { success: false, message: 'wtagtest client disabled', nodeValue: null };
    }

    const nodeValue = this.formatChuteId(chuteId);

    return new Promise((resolve, reject) => {
      try {
        // Create a TCP socket connection to wtagtest
        const client = net.createConnection(this.port, this.ip, () => {
          console.log(`📡 [wtagtest] Connected to ${this.ip}:${this.port}`);

          // Format message for wtagtest
          // This is a simple text-based protocol (adjust based on actual wtagtest protocol)
          const message = `NODE:${nodeValue}|ACTION:TURNON\r\n`;

          // Send the formatted message
          client.write(message, 'utf8', (err) => {
            if (err) {
              console.error(`❌ [wtagtest] Write failed: ${err.message}`);
              client.destroy();
              reject({
                success: false,
                error: `Write failed: ${err.message}`,
                nodeValue,
              });
              return;
            }

            console.log(`📤 [wtagtest] Sent command: NODE:${nodeValue}|ACTION:TURNON`);
          });
        });

        // Handle incoming data from wtagtest (acknowledgement)
        client.on('data', (data) => {
          const response = data.toString('utf8').trim();
          console.log(`📥 [wtagtest] Received response: ${response}`);
          client.destroy();

          // Check if response indicates success (adjust based on actual protocol)
          const isSuccess = response.toLowerCase().includes('ok') ||
                            response.toLowerCase().includes('success') ||
                            response.toLowerCase().includes('ack');

          resolve({
            success: isSuccess,
            message: response,
            nodeValue,
          });
        });

        // Handle connection errors
        client.on('error', (err) => {
          console.error(`❌ [wtagtest] Connection error: ${err.message}`);
          client.destroy();
          reject({
            success: false,
            error: err.message,
            nodeValue,
          });
        });

        // Handle timeout
        client.on('timeout', () => {
          console.warn(`⏱️  [wtagtest] Connection timeout after ${this.timeout}ms`);
          client.destroy();
          reject({
            success: false,
            error: `Timeout after ${this.timeout}ms`,
            nodeValue,
          });
        });

        // Set timeout on the socket
        client.setTimeout(this.timeout);

        // Handle end event
        client.on('end', () => {
          console.log('[wtagtest] Connection closed');
        });

      } catch (err) {
        console.error(`❌ [wtagtest] Unexpected error: ${err.message}`);
        reject({
          success: false,
          error: err.message,
          nodeValue,
        });
      }
    });
  }

  /**
   * Send chute_id with automatic retry logic
   * If send fails, automatically retries up to maxRetries times
   * @param {string|number} chuteId - Raw chute ID
   * @param {number} maxRetries - Number of retries (default 2)
   * @returns {Promise<{success: boolean, message: string, nodeValue: string, attempts: number}>}
   */
  async sendWithRetry(chuteId, maxRetries = 2) {
    let lastError;
    let attempts = 0;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      attempts = attempt;
      try {
        console.log(`🔄 [wtagtest] Send attempt ${attempt}/${maxRetries}`);
        const result = await this.sendChuteCommand(chuteId);

        if (result.success) {
          console.log(`✅ [wtagtest] Send succeeded on attempt ${attempt}`);
          return {
            ...result,
            attempts,
          };
        }

        // Even if response doesn't indicate success, still treat as sent
        // (wtagtest might not send back explicit success)
        console.log(`ℹ️  [wtagtest] Command sent (no explicit success confirmation)`);
        return {
          ...result,
          success: true, // Treat as success if message was sent
          attempts,
        };

      } catch (err) {
        lastError = err;
        console.warn(`⚠️  [wtagtest] Attempt ${attempt} failed: ${err.error || err.message || err}`);

        // Wait before retrying (except on last attempt)
        if (attempt < maxRetries) {
          const delayMs = 1000; // 1 second delay between retries
          console.log(`   Retrying in ${delayMs}ms...`);
          await new Promise(r => setTimeout(r, delayMs));
        }
      }
    }

    // All retries exhausted
    console.error(`❌ [wtagtest] All ${maxRetries} attempts failed`);
    throw {
      success: false,
      error: lastError?.error || 'All retries exhausted',
      attempts,
    };
  }

  /**
   * Enable/disable the client
   * Useful for testing or when wtagtest is not available
   */
  setEnabled(enabled) {
    this.enabled = enabled;
    console.log(`[wtagtest] Client ${enabled ? 'enabled' : 'disabled'}`);
  }
}

module.exports = WTagTestClient;
