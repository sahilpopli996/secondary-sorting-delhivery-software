# ATOP AT500 Pick-to-Light Controller - Official Specification

**Last Updated:** 2026-06-22  
**Version:** 1.0  
**Status:** PRODUCTION

---

## 1. Network Configuration

**Controller Details:**
```
IP Address: 10.0.50.100
Port: 4660
Protocol: Raw TCP (NOT HTTP)
Connection Type: Persistent (keep-alive)
Max Simultaneous Clients: 1 (do not run WTagTest + middleware together)
```

**Connection Method:**
```javascript
const net = require("net");
const socket = new net.Socket();
socket.connect(4660, "10.0.50.100");
socket.setKeepAlive(true, 5000);
socket.setNoDelay(true);  // Disable Nagle's algorithm
```

---

## 2. CCB Frame Structure

**General Frame Format:**
```
Byte 0   | CCB length low byte
Byte 1   | CCB length high byte
Byte 2   | Message type (0x60)
Byte 3   | Reserved (0x00)
Byte 4   | Reserved (0x00)
Byte 5   | Reserved (0x00)
Byte 6   | Sub-command
Byte 7   | Node address
Byte 8+  | Optional command data
```

### 2.1 Frame Length (Bytes 0-1)
- **Little-endian** 16-bit unsigned integer
- Includes entire CCB (header + data)
- Examples:
  ```
  Length 8  = 08 00
  Length 10 = 0A 00
  Length 15 = 0F 00
  ```

### 2.2 Message Type (Byte 2)
- **Standard value: 0x60** (AT500 controller interface)
- Do NOT use 0x61 (reserved for other models)

### 2.3 Reserved Bytes (Bytes 3-5)
- Always set to: `00 00 00`

### 2.4 Sub-Command (Byte 6)
| Value | Operation |
|-------|-----------|
| 0x00  | Display characters/numbers |
| 0x01  | Clear display and turn LED off |
| 0x02  | Turn LED ON |
| 0x03  | Turn LED OFF |

### 2.5 Node Address (Byte 7)
**Normal node range:** 0x01 to 0xFA (1-250)
```
Node 1  = 0x01
Node 2  = 0x02
Node 5  = 0x05
Node 23 = 0x17
```

**Special addresses:**
- **0xFC = Broadcast** (all nodes) - use with caution!

---

## 3. Command Reference

### 3.1 Clear Command
**Clear a single node:**
```
Subcommand: 0x01
Data: (none)
Length: 8 bytes
```

**Example - Clear node 1:**
```
08 00 60 00 00 00 01 01
```

**Clear all nodes (DESTRUCTIVE):**
```
08 00 60 00 00 00 01 FC
```

### 3.2 LED On Command
**Turn LED on for a node:**
```
Subcommand: 0x02
Data: (none)
Length: 8 bytes
```

**Example - LED on for node 5:**
```
08 00 60 00 00 00 02 05
```

### 3.3 LED Off Command
**Turn LED off for a node:**
```
Subcommand: 0x03
Data: (none)
Length: 8 bytes
```

**Example - LED off for node 5:**
```
08 00 60 00 00 00 03 05
```

### 3.4 Display Command (CRITICAL)
**Display characters or numbers on a node:**
```
Subcommand: 0x00
Data Length: 7 bytes EXACTLY
Total Frame Length: 8 + 7 = 15 bytes
```

**Display Data Structure (7 bytes):**
```
DATA[0] = Display position 6 (leftmost)
DATA[1] = Display position 5
DATA[2] = Display position 4
DATA[3] = Display position 3
DATA[4] = Display position 2
DATA[5] = Display position 1 (rightmost)
DATA[6] = Decimal-point bit mask (0x00 = no decimals)
```

**ASCII Character Codes:**
| Character | Hex Code |
|-----------|----------|
| Space     | 0x20     |
| 0         | 0x30     |
| 1         | 0x31     |
| 3         | 0x33     |
| 7         | 0x37     |
| A         | 0x41     |
| B         | 0x42     |
| C         | 0x43     |
| E         | 0x45     |
| R         | 0x52     |

**Example - Display "7" on node 2:**
```
Full value: 7
Padded (6 chars, right-aligned): "     7"
Hex payload: 20 20 20 20 20 37 00
Complete frame: 0F 00 60 00 00 00 00 02 20 20 20 20 20 37 00
```

**Example - Display "BCA" on node 2:**
```
Full value: BCA
Padded (6 chars, right-aligned): "   BCA"
Hex payload: 20 20 20 42 43 41 00
Complete frame: 0F 00 60 00 00 00 00 02 20 20 20 42 43 41 00
```

---

## 4. Correct Display Packet Builder

```javascript
function buildDisplayPacket(node, text) {
    // CRITICAL: Pad to exactly 6 characters, right-aligned
    const displayText = String(text)
        .slice(-6)              // Take last 6 chars if longer
        .padStart(6, " ");      // Pad left with spaces

    // Build the 7-byte payload
    return buildCcb({
        subCommand: 0x00,
        node,
        data: Buffer.concat([
            Buffer.from(displayText, "ascii"),  // 6 chars
            Buffer.from([0x00])                 // Dot mask
        ])
    });
}
```

---

## 5. TCP Receive Buffering

**CRITICAL RULE:** One TCP `data` event ≠ one complete CCB frame.

Accumulate bytes in a persistent buffer:

```javascript
let receiveBuffer = Buffer.alloc(0);

socket.on("data", (chunk) => {
    receiveBuffer = Buffer.concat([
        receiveBuffer,
        chunk
    ]);
    
    processFrames();
});

function processFrames() {
    while (receiveBuffer.length >= 2) {
        // Read the frame length (little-endian, first 2 bytes)
        const frameLength = receiveBuffer.readUInt16LE(0);
        
        if (frameLength < 8) {
            console.error("Invalid AT500 frame length:", frameLength);
            receiveBuffer = receiveBuffer.subarray(1);
            continue;
        }
        
        if (receiveBuffer.length < frameLength) {
            return;  // Wait for more data
        }
        
        // Extract and process one complete frame
        const frame = receiveBuffer.subarray(0, frameLength);
        receiveBuffer = receiveBuffer.subarray(frameLength);
        
        handleFrame(frame);
    }
}
```

---

## 6. Frame Parser

```javascript
function parseFrame(frame) {
    if (!Buffer.isBuffer(frame) || frame.length < 8) {
        throw new Error("Invalid AT500 frame");
    }

    const declaredLength = frame.readUInt16LE(0);
    
    if (declaredLength !== frame.length) {
        throw new Error(
            `Length mismatch: declared ${declaredLength}, ` +
            `received ${frame.length}`
        );
    }

    return {
        length: declaredLength,
        messageType: frame[2],
        subCommand: frame[6],
        node: frame[7],
        payload: frame.subarray(8),
        rawHex: frame.toString("hex"),
        receivedAt: new Date().toISOString()
    };
}
```

---

## 7. Known Working Commands

**Turn LED on for node 5:**
```
08 00 60 00 00 00 02 05
```

**Turn LED off for node 5:**
```
08 00 60 00 00 00 03 05
```

**Clear node 1:**
```
08 00 60 00 00 00 01 01
```

**Display "7" on node 2:**
```
0F 00 60 00 00 00 00 02 20 20 20 20 20 37 00
```

**Display "ABC" on node 4:**
```
0F 00 60 00 00 00 00 04 20 20 20 41 42 43 00
```

---

## 8. Common Mistakes

### ❌ WRONG: Sending just the character
```
Display "7" as: 08 00 60 00 00 00 00 02 37 00
Result: Extra "1" appears (hardware misinterprets next command)
```

### ✅ CORRECT: Sending full 6-char padded display
```
Display "7" as: 0F 00 60 00 00 00 00 02 20 20 20 20 20 37 00
Result: Just "7" displays correctly
```

### ❌ WRONG: Including character count
```
08 00 60 00 00 00 00 02 01 37 00
```

### ✅ CORRECT: Only padded text + dot mask
```
0F 00 60 00 00 00 00 02 20 20 20 20 20 37 00
```

---

## 9. Implementation Status

| Feature | Status | Notes |
|---------|--------|-------|
| Persistent TCP connection | ✅ COMPLETE | Keep-alive enabled |
| Frame parsing | ✅ COMPLETE | Full 6-byte header + variable data |
| Display command | ✅ COMPLETE | Always 7-byte payload (6 chars + dot mask) |
| LED on/off | ✅ COMPLETE | Working reliably |
| Clear command | ✅ COMPLETE | Works for individual and broadcast |
| Scanner input | ⏳ PENDING | Requires frame capture and analysis |
| Colour configuration | ⏳ PENDING | Needs subcommand verification |
| Blink/flash modes | ⏳ PENDING | Unverified protocol |

---

## 10. Safety Rules

- ✅ Always validate node address (0x01-0xFA or 0xFC broadcast)
- ✅ Never send broadcast (0xFC) without explicit request
- ✅ Queue all commands to prevent concurrent TCP writes
- ✅ Log all TX/RX frames in hex for debugging
- ✅ Implement reconnection with 3-second delay
- ✅ Track connection state (DISCONNECTED, CONNECTING, CONNECTED, ERROR)
- ✅ Never close socket after single command
- ✅ Set keep-alive on persistent connections
- ✅ Enable TCP_NODELAY to reduce latency

---

## 11. Testing Checklist

- [ ] Connect to 10.0.50.100:4660 and verify persistent connection
- [ ] Send LED ON command to node 5 and verify light
- [ ] Send LED OFF command to node 5 and verify light off
- [ ] Display "123" and verify display shows exactly "123" (no extra characters)
- [ ] Display "7" and verify displays exactly "7" (no "71")
- [ ] Display "BCA" and verify displays "BCA" (no extra junk)
- [ ] Send clear command and verify display blanks
- [ ] Scan WBN and verify correct chute lights up
- [ ] Verify reconnection after connection loss

---

## 12. Version History

| Date | Version | Changes |
|------|---------|---------|
| 2026-06-22 | 1.0 | Initial spec - display packet fixed from character-count to full 6-char padded format |

