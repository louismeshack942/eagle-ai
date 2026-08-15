import assert from "node:assert/strict";
import fs from "fs";
import { after, before, beforeEach, describe, it } from "node:test";
import { readDB, startServer, useDB } from "./helpers.js";
import app from "../server.js";

describe("routes", () => {
  let client;
  let dbFile;

  before(async () => {
    client = await startServer(app);
  });

  after(() => client.close());

  beforeEach(() => {
    dbFile = useDB(JSON.stringify({ users: {} }));
  });

  function seed(users) {
    fs.writeFileSync(dbFile, JSON.stringify({ users }));
  }

  it("GET / reports that the service is running", async () => {
    const response = await client.request("/");

    assert.equal(response.status, 200);
    assert.match(await response.text(), /EAGLE AI Running/);
  });

  it("POST /login creates the user and returns their record", async () => {
    const response = await client.postJSON("/login", { username: "louis" });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      message: "Login success",
      user: { products: [], history: [], plan: "free", usage: 0 }
    });
    assert.ok(readDB(dbFile).users.louis);
  });

  it("POST /add-product stores the product for the user", async () => {
    const response = await client.postJSON("/add-product", {
      username: "louis",
      name: "Neck Fan",
      price: 8,
      description: "Keeps you cool"
    });

    assert.deepEqual(await response.json(), { message: "Product added" });

    const [product] = readDB(dbFile).users.louis.products;
    assert.equal(product.name, "Neck Fan");
    assert.equal(product.price, 8);
    assert.equal(product.description, "Keeps you cool");
    assert.equal(typeof product.id, "number");
  });

  it("POST /add-product appends to the products the user already has", async () => {
    seed({
      louis: { products: [{ id: 1, name: "Neck Fan" }], history: [], plan: "free", usage: 0 }
    });

    await client.postJSON("/add-product", { username: "louis", name: "LED Light", price: 6 });

    assert.deepEqual(
      readDB(dbFile).users.louis.products.map((product) => product.name),
      ["Neck Fan", "LED Light"]
    );
  });

  it("GET /products returns the stored products for the user", async () => {
    seed({
      louis: { products: [{ id: 1, name: "Neck Fan" }], history: [], plan: "free", usage: 0 }
    });

    const response = await client.request("/products?username=louis");

    assert.deepEqual(await response.json(), [{ id: 1, name: "Neck Fan" }]);
  });

  it("GET /products returns an empty list for an unknown user", async () => {
    const response = await client.request("/products?username=newcomer");

    assert.deepEqual(await response.json(), []);
  });

  it("POST /chat returns a report and records usage and history", async () => {
    const response = await client.postJSON("/chat", { username: "louis" });
    const { reply } = await response.json();

    assert.match(reply, /PRODUCT OVERVIEW/);

    const user = readDB(dbFile).users.louis;
    assert.equal(user.usage, 1);
    assert.equal(user.history.length, 1);
    assert.equal(user.history[0].result, reply);
    assert.ok(user.history[0].product);
    assert.ok(user.history[0].date);
  });

  it("POST /chat blocks free users that reached the 10 request quota", async () => {
    seed({ louis: { products: [], history: [], plan: "free", usage: 10 } });

    const response = await client.postJSON("/chat", { username: "louis" });

    assert.deepEqual(await response.json(), { reply: "Upgrade to PRO to continue." });
    assert.equal(readDB(dbFile).users.louis.usage, 10);
  });

  it("POST /chat serves pro users beyond the free quota", async () => {
    seed({ louis: { products: [], history: [], plan: "pro", usage: 50 } });

    const response = await client.postJSON("/chat", { username: "louis" });
    const { reply } = await response.json();

    assert.match(reply, /PRODUCT OVERVIEW/);
    assert.equal(readDB(dbFile).users.louis.usage, 51);
  });

  it("GET /history returns the recorded chats", async () => {
    seed({
      louis: {
        products: [],
        history: [{ product: "Neck Fan", result: "report", date: "2026-01-01" }],
        plan: "free",
        usage: 1
      }
    });

    const response = await client.request("/history?username=louis");

    assert.deepEqual(await response.json(), [
      { product: "Neck Fan", result: "report", date: "2026-01-01" }
    ]);
  });

  it("GET /history returns an empty list for an unknown user", async () => {
    const response = await client.request("/history?username=stranger");

    assert.deepEqual(await response.json(), []);
  });

  it("POST /upgrade moves the user onto the pro plan and keeps their data", async () => {
    seed({
      louis: { products: [{ id: 1, name: "Neck Fan" }], history: [], plan: "free", usage: 4 }
    });

    const response = await client.postJSON("/upgrade", { username: "louis" });

    assert.deepEqual(await response.json(), { message: "Upgraded to PRO" });

    const user = readDB(dbFile).users.louis;
    assert.equal(user.plan, "pro");
    assert.equal(user.usage, 4);
    assert.equal(user.products.length, 1);
  });
});
