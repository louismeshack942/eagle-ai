import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config();

const app = express();

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) {
        return callback(null, true);
      }
      const error = new Error("Origin not allowed");
      error.status = 403;
      return callback(error);
    },
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Admin-Key"]
  })
);
app.use(express.json({ limit: "16kb" }));

// ======================
// DATABASE
// ======================
const DB_FILE = path.resolve("./eagle-db.json");

function writeDB(db) {
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(tmpFile, DB_FILE);
}

if (!fs.existsSync(DB_FILE)) {
  writeDB({ users: {} });
}

function getDB() {
  try {
    const db = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    const users = Object.create(null);
    for (const [name, user] of Object.entries(db.users || {})) {
      users[name] = user;
    }
    return { users };
  } catch {
    return { users: Object.create(null) };
  }
}

function saveDB(db) {
  writeDB(db);
}

// ======================
// INPUT VALIDATION
// ======================
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,32}$/;
const RESERVED_USERNAMES = new Set(["__proto__", "constructor", "prototype"]);
const MAX_TEXT_LENGTH = 500;

function parseUsername(value) {
  if (typeof value !== "string" || !USERNAME_PATTERN.test(value)) return null;
  if (RESERVED_USERNAMES.has(value)) return null;
  return value;
}

function parsePassword(value) {
  if (typeof value !== "string" || value.length < 8 || value.length > 200) {
    return null;
  }
  return value;
}

function parseText(value, maxLength = MAX_TEXT_LENGTH) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return trimmed;
}

function parsePrice(value) {
  const price = typeof value === "string" ? Number(value) : value;
  if (typeof price !== "number" || !Number.isFinite(price)) return null;
  if (price < 0 || price > 1_000_000) return null;
  return price;
}

// ======================
// RATE LIMITING
// ======================
function rateLimiter({ windowMs, max }) {
  const hits = new Map();

  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ error: "Too many requests" });
    }
    return next();
  };
}

app.use(rateLimiter({ windowMs: 60_000, max: 120 }));
const loginLimiter = rateLimiter({ windowMs: 15 * 60_000, max: 10 });

// ======================
// USER SYSTEM
// ======================
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const sessions = new Map();

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function verifyPassword(password, user) {
  if (typeof user.salt !== "string" || typeof user.passwordHash !== "string") {
    return false;
  }

  const { hash } = hashPassword(password, user.salt);
  const expected = Buffer.from(user.passwordHash, "hex");
  const actual = Buffer.from(hash, "hex");
  return (
    expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
  );
}

function findUser(db, username) {
  return Object.prototype.hasOwnProperty.call(db.users, username)
    ? db.users[username]
    : null;
}

function createUser(db, username, password) {
  const { salt, hash } = hashPassword(password);
  db.users[username] = {
    passwordHash: hash,
    salt,
    products: [],
    history: [],
    plan: "free",
    usage: 0
  };
  return db.users[username];
}

function publicUser(username, user) {
  return {
    username,
    plan: user.plan,
    usage: user.usage,
    products: user.products
  };
}

function createSession(username) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, { username, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function requireAuth(req, res, next) {
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  const session = token ? sessions.get(token) : null;

  if (!session) {
    return res.status(401).json({ error: "Authentication required" });
  }

  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return res.status(401).json({ error: "Session expired" });
  }

  const db = getDB();
  const user = findUser(db, session.username);
  if (!user) {
    sessions.delete(token);
    return res.status(401).json({ error: "Authentication required" });
  }

  req.db = db;
  req.username = session.username;
  req.user = user;
  return next();
}

// ======================
// PRODUCT ENGINE (OFFLINE SMART)
// ======================
function getWinningProduct() {
  const products = [
    { name: "Portable Neck Fan", price: 8 },
    { name: "LED Motion Sensor Light", price: 6 },
    { name: "Mini Blender USB Rechargeable", price: 12 },
    { name: "Smart Water Bottle Reminder", price: 10 },
    { name: "Magnetic Phone Holder Car Mount", price: 5 }
  ];

  return products[Math.floor(Math.random() * products.length)];
}

// ======================
// AI ENGINE (FULL BUSINESS GENERATOR)
// ======================
function generateAI(product) {
  const cost = product.price;
  const sell = (cost * 4).toFixed(2);

  return `
==============================
🧠 PRODUCT OVERVIEW
==============================
${product.name}

==============================
📊 VALIDATION DATA
==============================
- Demand: High
- Competition: Medium
- Cost: $${cost}
- Selling Price: $${sell}
- Profit: ${(sell - cost).toFixed(2)}

==============================
🛒 SUPPLIER
==============================
- Source: AliExpress
- Shipping: 7–14 days

==============================
🌐 PRODUCT PAGE
==============================
Headline:
"Upgrade Your Life Instantly 🔥"

Story:
People struggle daily with inconvenience.
This product solves it instantly.

Benefits:
✔ Easy to use
✔ Saves time
✔ Portable

CTA:
"Buy Now – Limited Stock"

==============================
⭐ REVIEWS
==============================
⭐⭐⭐⭐⭐ James:
"Amazing product, highly recommend!"

⭐⭐⭐⭐⭐ Linda:
"Exactly what I needed!"

⭐⭐⭐⭐⭐ Kevin:
"Works perfectly!"

==============================
🎯 TIKTOK AD
==============================
Hook:
"This product is trending right now!"

Scene:
Problem → Solution → Result

CTA:
"Get yours today!"

==============================
📣 META ADS
==============================
Primary:
"Everyone is switching to this!"

Headline:
"Limited Offer"

==============================
🎥 CONTENT IDEAS
==============================
- Before/After
- Reaction video
- Demo

==============================
🚀 MARKETING PLAN
==============================
- 3 TikTok posts daily
- Instagram reels
- WhatsApp closing

==============================
💰 PRICING RULE
==============================
Cost: $${cost}
Sell: $${sell} (4x rule applied)
`;
}

// ======================
// ROUTES
// ======================

// HOME
app.get("/", (req, res) => {
  res.send("EAGLE AI Running 🚀");
});

// LOGIN (also registers a new account on first use)
app.post("/login", loginLimiter, (req, res) => {
  const username = parseUsername(req.body?.username);
  const password = parsePassword(req.body?.password);

  if (!username || !password) {
    return res.status(400).json({
      error:
        "username must be 3-32 chars (letters, digits, _ or -) and password at least 8 chars"
    });
  }

  const db = getDB();
  let user = findUser(db, username);

  if (!user) {
    user = createUser(db, username, password);
    saveDB(db);
  } else if (!verifyPassword(password, user)) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  return res.json({
    message: "Login success",
    token: createSession(username),
    user: publicUser(username, user)
  });
});

// ADD PRODUCT
app.post("/add-product", requireAuth, (req, res) => {
  const name = parseText(req.body?.name, 120);
  const price = parsePrice(req.body?.price);
  const description = parseText(req.body?.description, MAX_TEXT_LENGTH);

  if (!name || price === null || !description) {
    return res.status(400).json({ error: "Invalid product payload" });
  }

  const { db, user, username } = req;

  if (user.products.length >= 200) {
    return res.status(409).json({ error: "Product limit reached" });
  }

  user.products.push({
    id: crypto.randomUUID(),
    name,
    price,
    description
  });

  db.users[username] = user;
  saveDB(db);

  res.json({ message: "Product added" });
});

// GET PRODUCTS
app.get("/products", requireAuth, (req, res) => {
  res.json(req.user.products);
});

// AI CHAT
app.post("/chat", requireAuth, (req, res) => {
  const { db, user, username } = req;

  if (user.plan === "free" && user.usage >= 10) {
    return res.json({
      reply: "Upgrade to PRO to continue."
    });
  }

  const product = getWinningProduct();
  const result = generateAI(product);

  user.history.push({
    product: product.name,
    result,
    date: new Date()
  });

  user.usage += 1;

  db.users[username] = user;
  saveDB(db);

  res.json({ reply: result });
});

// HISTORY
app.get("/history", requireAuth, (req, res) => {
  res.json(req.user.history);
});

// UPGRADE
// Plan changes are privileged: the caller must present the admin key, which a
// payment provider webhook handler is expected to hold. Without it the endpoint
// is disabled so accounts cannot upgrade themselves for free.
app.post("/upgrade", requireAuth, (req, res) => {
  const adminKey = process.env.ADMIN_API_KEY;

  if (!adminKey) {
    return res.status(503).json({ error: "Upgrades are not configured" });
  }

  const provided = req.get("x-admin-key") || "";
  const expectedBuffer = Buffer.from(adminKey);
  const providedBuffer = Buffer.from(provided);

  if (
    expectedBuffer.length !== providedBuffer.length ||
    !crypto.timingSafeEqual(expectedBuffer, providedBuffer)
  ) {
    return res.status(403).json({ error: "Payment verification required" });
  }

  const { db, user, username } = req;
  user.plan = "pro";
  db.users[username] = user;
  saveDB(db);

  res.json({ message: "Upgraded to PRO" });
});

// ======================
app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(err.status || 500).json({ error: "Request failed" });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} 🚀`);
});
