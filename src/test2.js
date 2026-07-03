const net = require("net");

const CONTROLLER_IP = "10.0.50.100";
const CONTROLLER_PORT = 4660;

const TARGET_NODE = 5;
const MESSAGE_TYPE = 0x60;

function buildCcb(subCommand, node, data = []) {
    const payload = Buffer.isBuffer(data)
        ? data
        : Buffer.from(data);

    const length = 8 + payload.length;

    const header = Buffer.from([
        length & 0xff,          // Total length: low byte
        (length >> 8) & 0xff,  // Total length: high byte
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
    const displayText = String(text)
        .slice(-6)
        .padStart(6, " ");

    return buildCcb(
        0x00, // Display command
        node,
        Buffer.concat([
            Buffer.from(displayText, "ascii"),
            Buffer.from([0x00])  // Dot mask: no decimal points
        ])
    );
}

// Clear node 4.
const clearPacket = buildCcb(
    0x01,
    TARGET_NODE
);

// Set node 4 colour to green.
//
// 0x1F = configuration command
// 0x00 = colour configuration
// 0x01 = green
const greenPacket = buildCcb(
    0x1f,
    TARGET_NODE,
    [0x00, 0x01]
);

// Display BCA on node 4.
const displayPacket = buildDisplayPacket(
    TARGET_NODE,
    "BCA"
);

// Turn the indicator lamp on.
const ledOnPacket = buildCcb(
    0x02,
    TARGET_NODE
);

// Configure blink interval.
const blinkIntervalPacket = buildCcb(
    0x12,
    TARGET_NODE,
    [
        0x00,
        0x02
    ]
);

// Start lamp blinking.
const blinkPacket = buildCcb(
    0x11,
    TARGET_NODE
);

// Combine all frames into one TCP payload.
const completePayload = Buffer.concat([
    clearPacket,
    greenPacket,
    displayPacket,
    ledOnPacket,
    blinkIntervalPacket,
    blinkPacket
]);

const socket = net.createConnection(
    {
        host: CONTROLLER_IP,
        port: CONTROLLER_PORT
    },
    () => {
        console.log(
            `Connected to AT500 at ${CONTROLLER_IP}:${CONTROLLER_PORT}`
        );

        console.log(`Sending commands to node ${TARGET_NODE}`);
        console.log("Complete payload hex:", completePayload.toString("hex"));

        socket.end(completePayload, () => {
            console.log(
                `All commands transmitted to node ${TARGET_NODE}`
            );
        });
    }
);

socket.setNoDelay(true);
socket.setKeepAlive(false);
socket.setTimeout(3000);

socket.on("data", (data) => {
    console.log("Controller response hex:", data.toString("hex"));
});

socket.on("timeout", () => {
    console.error("Controller response timeout");
    socket.destroy();
});

socket.on("error", (error) => {
    console.error(
        "AT500 communication error:",
        error.code,
        error.message
    );
});

socket.on("close", () => {
    console.log("Connection closed");
});