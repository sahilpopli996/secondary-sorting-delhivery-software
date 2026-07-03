console.log("TEST 1: Direct console.log works");

const app = require("./src/app.js");

console.log("TEST 2: App module loaded");
console.log("TEST 3: App has", Object.keys(app).length, "properties");
