import express from "express";
import cors from "cors";
import fs from "fs";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

const app = express();
app.use(cors());
app.use(express.json());

// ======================
// DATABASE
// ======================
function dbFile() {
  return process.env.EAGLE_DB_FILE || "./eagle-db.json";
}

if (!fs.existsSync(dbFile())) {
  fs.writeFileSync(dbFile(), JSON.stringify({ users: {} }, null, 2));
}

export function getDB() {
  try {
    return JSON.parse(fs.readFileSync(dbFile()));
  } catch {
    return { users: {} };
  }
}

export function saveDB(db) {
  fs.writeFileSync(dbFile(), JSON.stringify(db, null, 2));
}

// ======================
// USER SYSTEM
// ======================
export function getUser(username) {
  const db = getDB();

  if (!db.users[username]) {
    db.users[username] = {
      products: [],
      history: [],
      plan: "free",
      usage: 0
    };
    saveDB(db);
  }

  return db.users[username];
}

// ======================
// PRODUCT ENGINE (OFFLINE SMART)
// ======================
export function getWinningProduct() {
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
export function generateAI(product) {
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
  const { username } = req.body;
  const user = getUser(username);

  res.json({ message: "Login success", user });
});

// ADD PRODUCT
app.post("/add-product", (req, res) => {
  const { username, name, price, description } = req.body;

  const db = getDB();
  const user = getUser(username);

  user.products.push({
    id: Date.now(),
    name,
    price,
    description
  });

  db.users[username] = user;
  saveDB(db);

  res.json({ message: "Product added" });
});

// GET PRODUCTS
app.get("/products", (req, res) => {
  const { username } = req.query;
  const user = getUser(username);

  res.json(user.products);
});

// AI CHAT
app.post("/chat", (req, res) => {
  const { username } = req.body;

  const db = getDB();
  const user = getUser(username);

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
app.get("/history", (req, res) => {
  const { username } = req.query;
  const user = getUser(username);

  res.json(user.history);
});

// UPGRADE
app.post("/upgrade", (req, res) => {
  const { username } = req.body;

  const db = getDB();
  const user = getUser(username);

  user.plan = "pro";

  db.users[username] = user;
  saveDB(db);

  res.json({ message: "Upgraded to PRO" });
});

// ======================
if (process.env.NODE_ENV !== "test") {
  app.listen(3000, () => {
    console.log("Server running on port 3000 🚀");
  });
}

export default app;
