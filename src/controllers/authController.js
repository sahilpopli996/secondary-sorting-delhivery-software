const crypto = require("crypto");
const db = require("../config/db");

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

const generateSalt = () => crypto.randomBytes(16).toString("hex");

const hashPassword = (password, salt) => {
  return crypto.pbkdf2Sync(password, salt, 100000, 64, "sha512").toString("hex");
};

const generateToken = () => crypto.randomBytes(32).toString("hex");

const ensureAuthTables = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS auth_users (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS auth_sessions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      token TEXT UNIQUE NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      expires_at TIMESTAMP NOT NULL
    );
  `);
};

const signup = async (req, res) => {
  try {
    await ensureAuthTables();

    const username = String(req.body?.username || "").trim();
    const password = String(req.body?.password || "");

    if (!username || !password) {
      return res.status(400).json({ success: false, error: "Username and password are required." });
    }

    const existing = await db.query("SELECT id FROM auth_users WHERE LOWER(username) = LOWER($1)", [username]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, error: "Username already exists." });
    }

    const salt = generateSalt();
    const passwordHash = hashPassword(password, salt);

    const result = await db.query(
      "INSERT INTO auth_users (username, password_hash, password_salt) VALUES ($1, $2, $3) RETURNING id, username, created_at",
      [username, passwordHash, salt]
    );

    return res.status(201).json({ success: true, user: result.rows[0] });
  } catch (error) {
    console.error("Auth signup failed:", error);
    return res.status(500).json({ success: false, error: "Unable to create account." });
  }
};

const login = async (req, res) => {
  try {
    await ensureAuthTables();

    const username = String(req.body?.username || "").trim();
    const password = String(req.body?.password || "");

    if (!username || !password) {
      return res.status(400).json({ success: false, error: "Username and password are required." });
    }

    const userResult = await db.query("SELECT * FROM auth_users WHERE LOWER(username) = LOWER($1)", [username]);
    const user = userResult.rows[0];
    if (!user) {
      return res.status(401).json({ success: false, error: "Invalid username or password." });
    }

    const passwordHash = hashPassword(password, user.password_salt);
    if (!crypto.timingSafeEqual(Buffer.from(passwordHash), Buffer.from(user.password_hash))) {
      return res.status(401).json({ success: false, error: "Invalid username or password." });
    }

    const token = generateToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    await db.query(
      "INSERT INTO auth_sessions (user_id, token, expires_at) VALUES ($1, $2, $3)",
      [user.id, token, expiresAt]
    );

    return res.status(200).json({
      success: true,
      token,
      user: { id: user.id, username: user.username },
      expiresAt,
    });
  } catch (error) {
    console.error("Auth login failed:", error);
    return res.status(500).json({ success: false, error: "Unable to sign in." });
  }
};

const me = async (req, res) => {
  try {
    await ensureAuthTables();

    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";

    if (!token) {
      return res.status(401).json({ success: false, error: "Missing session token." });
    }

    const sessionResult = await db.query(
      "SELECT s.*, u.username FROM auth_sessions s JOIN auth_users u ON u.id = s.user_id WHERE s.token = $1 AND s.expires_at > NOW()",
      [token]
    );

    if (sessionResult.rows.length === 0) {
      return res.status(401).json({ success: false, error: "Session expired or invalid." });
    }

    const session = sessionResult.rows[0];
    return res.status(200).json({ success: true, user: { id: session.user_id, username: session.username } });
  } catch (error) {
    console.error("Auth me failed:", error);
    return res.status(500).json({ success: false, error: "Unable to validate session." });
  }
};

module.exports = { signup, login, me };
