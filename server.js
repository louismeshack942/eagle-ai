import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { getDB, initDB, saveDB } from "./db.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

initDB();

// ======================
// ERRORS
// ======================
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

// ======================
// USER SYSTEM
// ======================
function requireUsername(source) {
  const username = source?.username ?? source?.userId;

  if (typeof username !== "string" || username.trim() === "") {
    throw new HttpError(400, "A non-empty \"username\" is required");
  }

  return username.trim();
}

function getUser(db, username) {
  if (!db.users[username]) {
    db.users[username] = {
      products: [],
      history: [],
      plan: "free",
      usage: 0
    };
  }

  return db.users[username];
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

// LOGIN
app.post("/login", (req, res) => {
  const username = requireUsername(req.body);

  const db = getDB();
  const user = getUser(db, username);
  saveDB(db);

  res.json({ message: "Login success", username, user });
});

// ADD PRODUCT
app.post("/add-product", (req, res) => {
  const username = requireUsername(req.body);
  const { name, price, description } = req.body ?? {};

  if (typeof name !== "string" || name.trim() === "") {
    throw new HttpError(400, "A non-empty product \"name\" is required");
  }

  const parsedPrice = Number(price);
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    throw new HttpError(400, "\"price\" must be a non-negative number");
  }

  const db = getDB();
  const user = getUser(db, username);

  user.products.push({
    id: Date.now(),
    name: name.trim(),
    price: parsedPrice,
    description: typeof description === "string" ? description : ""
  });

  saveDB(db);

  res.json({ message: "Product added" });
});

// GET PRODUCTS
app.get("/products", (req, res) => {
  const username = requireUsername(req.query);

  const db = getDB();
  const user = getUser(db, username);

  res.json(user.products);
});

// AI CHAT
app.post("/chat", (req, res) => {
  const username = requireUsername(req.body);

  const db = getDB();
  const user = getUser(db, username);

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

  saveDB(db);

  res.json({ reply: result });
});

// HISTORY
app.get("/history", (req, res) => {
  const username = requireUsername(req.query);

  const db = getDB();
  const user = getUser(db, username);

  res.json(user.history);
});

// UPGRADE
app.post("/upgrade", (req, res) => {
  const username = requireUsername(req.body);

  const db = getDB();
  const user = getUser(db, username);

  user.plan = "pro";

  saveDB(db);

  res.json({ message: "Upgraded to PRO" });
});

// ======================
// ERROR HANDLING
// ======================
app.use((req, res) => {
  res.status(404).json({ error: `Unknown route ${req.method} ${req.path}` });
});

app.use((err, req, res, next) => {
  const rawStatus = err instanceof HttpError ? err.status : err.status ?? err.statusCode;
  const status = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus <= 599
    ? rawStatus
    : 500;

  if (status >= 500) {
    console.error(`Unhandled error on ${req.method} ${req.path}:`, err);
  }

  if (res.headersSent) {
    return next(err);
  }

  res.status(status).json({
    error: status >= 500 ? "Internal server error" : err.message
  });
});

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  process.exit(1);
});

// ======================
const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} 🚀`);
});

server.on("error", (err) => {
  console.error(`Failed to start server on port ${PORT}:`, err);
  process.exit(1);
});
