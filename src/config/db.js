const { Pool } = require("pg");
require("dotenv").config();

console.log("DB_HOST =", process.env.DB_HOST);
console.log("DB_PORT =", process.env.DB_PORT);
console.log("DB_USER =", process.env.DB_USER);
console.log("DB_PASSWORD =", process.env.DB_PASSWORD);
console.log("DB_NAME =", process.env.DB_NAME);

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  max: 20,              // Increase from default 10 to handle concurrent scans
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// Basic connection check and resilient error handling
pool.connect()
  .then(() => {
    console.log("PostgreSQL Connected");
  })
  .catch((err) => {
    console.error("DB Connection Error");
    console.error(err.message);
  });

// Prevent unhandled errors emitted by idle clients from crashing the process.
// The pool will emit 'error' when a client emits an error while idle.
pool.on('error', (err, client) => {
  console.error('Postgres pool idle client error', err && err.message ? err.message : err);
});

// Optional: catch top-level unhandled rejections and exceptions to avoid sudden exits
process.on('unhandledRejection', (reason) => {
  console.error('UNHANDLED_REJECTION', reason && reason.message ? reason.message : reason);
});
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT_EXCEPTION', err && err.message ? err.message : err);
});

module.exports = pool;