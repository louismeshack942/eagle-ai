import assert from "node:assert/strict";
import fs from "fs";
import { beforeEach, describe, it } from "node:test";
import { readDB, reimport, useDB } from "./helpers.js";
import { getDB, saveDB } from "../db.js";

describe("db", () => {
  let dbFile;

  beforeEach(() => {
    dbFile = useDB(JSON.stringify({ products: [] }));
  });

  it("creates an empty database file on import when none exists", async () => {
    const { dbFile: fresh } = await reimport("../db.js");

    assert.equal(fs.existsSync(fresh), true);
    assert.deepEqual(readDB(fresh), { products: [] });
  });

  it("keeps an existing database file untouched on import", async () => {
    const existing = JSON.stringify({ products: [{ name: "Neck Fan" }] });
    const { dbFile: fresh } = await reimport("../db.js", existing);

    assert.deepEqual(readDB(fresh), { products: [{ name: "Neck Fan" }] });
  });

  it("reads the database contents", () => {
    fs.writeFileSync(
      dbFile,
      JSON.stringify({ products: [{ name: "Mini Blender", price: 12 }] })
    );

    assert.deepEqual(getDB(), {
      products: [{ name: "Mini Blender", price: 12 }]
    });
  });

  it("writes the database contents as indented JSON", () => {
    saveDB({ products: [{ name: "LED Light" }] });

    assert.equal(
      fs.readFileSync(dbFile, "utf8"),
      JSON.stringify({ products: [{ name: "LED Light" }] }, null, 2)
    );
  });

  it("round-trips saved data through getDB", () => {
    const db = { products: [{ name: "Phone Holder", price: 5 }] };

    saveDB(db);

    assert.deepEqual(getDB(), db);
  });

  it("throws when the database file holds invalid JSON", () => {
    fs.writeFileSync(dbFile, "not json");

    assert.throws(() => getDB(), SyntaxError);
  });
});
