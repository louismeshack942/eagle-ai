import assert from "node:assert/strict";
import fs from "fs";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { readDB, reimport, useDB } from "./helpers.js";
import { generateAI, getDB, getUser, getWinningProduct, saveDB } from "../server.js";

const CATALOGUE = [
  { name: "Portable Neck Fan", price: 8 },
  { name: "LED Motion Sensor Light", price: 6 },
  { name: "Mini Blender USB Rechargeable", price: 12 },
  { name: "Smart Water Bottle Reminder", price: 10 },
  { name: "Magnetic Phone Holder Car Mount", price: 5 }
];

describe("server database helpers", () => {
  let dbFile;

  beforeEach(() => {
    dbFile = useDB(JSON.stringify({ users: {} }));
  });

  it("creates an empty user map on import when no database exists", async () => {
    const { dbFile: fresh } = await reimport("../server.js");

    assert.equal(fs.existsSync(fresh), true);
    assert.deepEqual(readDB(fresh), { users: {} });
  });

  it("falls back to an empty user map when the file is corrupt", () => {
    fs.writeFileSync(dbFile, "{ broken");

    assert.deepEqual(getDB(), { users: {} });
  });

  it("falls back to an empty user map when the file is missing", () => {
    fs.rmSync(dbFile);

    assert.deepEqual(getDB(), { users: {} });
  });

  it("persists and reloads the user map", () => {
    const db = { users: { louis: { products: [], history: [], plan: "pro", usage: 3 } } };

    saveDB(db);

    assert.deepEqual(getDB(), db);
    assert.deepEqual(readDB(dbFile), db);
  });
});

describe("getUser", () => {
  let dbFile;

  beforeEach(() => {
    dbFile = useDB(JSON.stringify({ users: {} }));
  });

  it("creates and persists a free-plan user on first access", () => {
    const user = getUser("louis");

    assert.deepEqual(user, { products: [], history: [], plan: "free", usage: 0 });
    assert.deepEqual(readDB(dbFile).users.louis, user);
  });

  it("returns the stored user without resetting their data", () => {
    const stored = {
      products: [{ name: "Neck Fan" }],
      history: [{ product: "Neck Fan" }],
      plan: "pro",
      usage: 7
    };
    fs.writeFileSync(dbFile, JSON.stringify({ users: { louis: stored } }));

    assert.deepEqual(getUser("louis"), stored);
  });

  it("keeps users isolated from each other", () => {
    getUser("louis");
    getUser("ada");

    assert.deepEqual(Object.keys(readDB(dbFile).users).sort(), ["ada", "louis"]);
  });
});

describe("getWinningProduct", () => {
  afterEach(() => mock.restoreAll());

  it("returns a product from the catalogue", () => {
    for (let i = 0; i < 25; i++) {
      const product = getWinningProduct();

      assert.ok(
        CATALOGUE.some(
          (candidate) =>
            candidate.name === product.name && candidate.price === product.price
        ),
        `unexpected product: ${JSON.stringify(product)}`
      );
    }
  });

  it("picks the first catalogue entry when Math.random returns 0", () => {
    mock.method(Math, "random", () => 0);

    assert.deepEqual(getWinningProduct(), CATALOGUE[0]);
  });

  it("picks the last catalogue entry when Math.random approaches 1", () => {
    mock.method(Math, "random", () => 0.99);

    assert.deepEqual(getWinningProduct(), CATALOGUE[4]);
  });
});

describe("generateAI", () => {
  it("applies the 4x pricing rule", () => {
    const report = generateAI({ name: "Portable Neck Fan", price: 8 });

    assert.match(report, /- Cost: \$8/);
    assert.match(report, /- Selling Price: \$32\.00/);
    assert.match(report, /- Profit: 24\.00/);
    assert.match(report, /Sell: \$32\.00 \(4x rule applied\)/);
  });

  it("includes the product name and every report section", () => {
    const report = generateAI({ name: "Mini Blender", price: 12 });

    assert.match(report, /Mini Blender/);
    for (const section of [
      "PRODUCT OVERVIEW",
      "VALIDATION DATA",
      "SUPPLIER",
      "PRODUCT PAGE",
      "REVIEWS",
      "TIKTOK AD",
      "META ADS",
      "CONTENT IDEAS",
      "MARKETING PLAN",
      "PRICING RULE"
    ]) {
      assert.match(report, new RegExp(section));
    }
  });

  it("formats fractional prices to two decimals", () => {
    const report = generateAI({ name: "Odd Price", price: 2.5 });

    assert.match(report, /- Selling Price: \$10\.00/);
    assert.match(report, /- Profit: 7\.50/);
  });
});
