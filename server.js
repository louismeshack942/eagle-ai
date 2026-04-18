import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

// ======================
// USERS (MULTI USER)
// ======================
const users = {};

function getUser(userId) {
  if (!users[userId]) {
    users[userId] = {
      plan: "free",
      requests: 0,
      limit: 5,
      products: [],
    };
  }
  return users[userId];
}

// ======================
// PAYWALL
// ======================
function checkLimit(userId) {
  const user = getUser(userId);

  if (user.plan === "pro") return true;

  if (user.requests >= user.limit) return false;

  user.requests += 1;
  return true;
}

// ======================
// BUSINESS LOGIC
// ======================
function getHeroProduct(products) {
  if (!products.length) return null;
  return products[0];
}

function moneyEngine(products) {
  if (!products.length) return null;
  return products[0];
}

function trendEngine() {
  const ideas = ["Gadgets", "Fitness", "Beauty", "Accessories"];
  return ideas[Math.floor(Math.random() * ideas.length)];
}

function salesMachine(product) {
  if (!product) return null;

  return {
    hook: `This ${product.name} is going viral...`,
    script: `Problem → Solution → Result using ${product.name}`,
    caption: "Stop scrolling — this is worth it.",
  };
}

// ======================
// ROUTES
// ======================

app.get("/", (req, res) => {
  res.send("EAGLE AI ONLINE 🚀");
});

// ADD PRODUCT
app.post("/add-product", (req, res) => {
  const { userId, name, price, description } = req.body;
  const user = getUser(userId);

  user.products.push({
    id: Date.now(),
    name,
    price,
    description,
  });

  res.json({ message: "Product added" });
});

// GET PRODUCTS
app.get("/products", (req, res) => {
  const user = getUser(req.query.userId);
  res.json(user.products);
});

// UPGRADE
  const user = getUser(req.body.userId);
  user.plan = "pro";
  user.requests = 0;

  res.json({ message: "Upgraded to PRO" });
});app.post("/upgrade", (req, res) => {
  const { userId } = req.body;
  const user = getUser(userId);

  // Simulated pricing
  const price = 9; // $9/month

  // Simulate payment success
  const paymentSuccess = true;

  if (!paymentSuccess) {
    return res.json({ error: "Payment failed" });
  }

  user.plan = "pro";
  user.requests = 0;

  res.json({
    message: "Payment successful",
    plan: "pro",
    price: price
  });
});

// ======================
// CHAT (IMPORTANT FIXED)
// ======================
app.post("/chat", (req, res) => {
  const { userId, message } = req.body;

  const allowed = checkLimit(userId);

  if (!allowed) {
    return res.json({
      reply: "🚫 Limit reached. Upgrade to PRO.",
    });
  }

  const user = getUser(userId);
  const products = user.products;

  const hero = getHeroProduct(products);
  const campaign = salesMachine(hero);
  const trend = trendEngine();

  let response = "";

  const msg = message.toLowerCase();

  if (msg.includes("money")) {
    response = `💰 SELL THIS: ${hero?.name || "No product"}`;
  } 
  else if (msg.includes("trend")) {
    response = `📈 TREND: ${trend}`;
  } 
  else if (msg.includes("sell")) {
    response = `
HOOK: ${campaign?.hook || "No product"}
SCRIPT: ${campaign?.script || ""}
`;
  } 
  else {
    response = "🤖 Commands: money, trend, sell";
  }

  res.json({ reply: response });
});
app.post("/login", (req, res) => {
  const { userId } = req.body;

  if (!userId) {
    return res.json({ error: "UserId required" });
  }

  // create user if not exists
  getUser(userId);

  res.json({
    message: "Login successful",
    userId: userId
  });
});

// ======================
  console.log("Server running 🚀");

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("Server running on port " + PORT);
});
