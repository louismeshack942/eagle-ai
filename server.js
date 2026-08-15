import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { getUser, updateUser } from "./db.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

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
  const { username } = req.body;
  const user = getUser(username);

  res.json({ message: "Login success", user });
});

// ADD PRODUCT
app.post("/add-product", (req, res) => {
  const { username, name, price, description } = req.body;

  updateUser(username, (user) => {
    user.products.push({
      id: Date.now(),
      name,
      price,
      description
    });
  });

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

  const user = getUser(username);

  if (user.plan === "free" && user.usage >= 10) {
    return res.json({
      reply: "Upgrade to PRO to continue."
    });
  }

  const product = getWinningProduct();
  const result = generateAI(product);

  updateUser(username, (u) => {
    u.history.push({
      product: product.name,
      result,
      date: new Date()
    });

    u.usage += 1;
  });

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

  updateUser(username, (user) => {
    user.plan = "pro";
  });

  res.json({ message: "Upgraded to PRO" });
});

// ======================
app.listen(3000, () => {
  console.log("Server running on port 3000 🚀");
});
