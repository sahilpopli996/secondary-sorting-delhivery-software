console.log("\n\n🔴🔴🔴 FRESH TEST APP IS RUNNING 🔴🔴🔴\n");

const fs = require("fs");
fs.writeFileSync("fresh-app-test.log", `Fresh app started at ${new Date().toISOString()}\n`, {flag: 'a'});

console.log("About to require express...");

const express = require("express");

console.log("Express required!");

const app = express();

app.listen(4001, () => {
  console.log("Fresh test app listening on port 4001");
});
