import fs from "fs";
import path from "path";

const DB_FILE = path.resolve("./eagle-db.json");

const EMPTY_DB = { users: {} };

export function initDB() {
  if (fs.existsSync(DB_FILE)) return;

  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(EMPTY_DB, null, 2));
  } catch (err) {
    throw new Error(`Failed to create database at ${DB_FILE}: ${err.message}`, {
      cause: err
    });
  }
}

export function getDB() {
  let raw;

  try {
    raw = fs.readFileSync(DB_FILE, "utf8");
  } catch (err) {
    if (err.code === "ENOENT") {
      initDB();
      return structuredClone(EMPTY_DB);
    }
    throw new Error(`Failed to read database ${DB_FILE}: ${err.message}`, {
      cause: err
    });
  }

  let db;
  try {
    db = JSON.parse(raw);
  } catch (err) {
    throw new Error(
      `Database ${DB_FILE} contains invalid JSON and will not be overwritten: ${err.message}`,
      { cause: err }
    );
  }

  if (db === null || typeof db !== "object" || Array.isArray(db)) {
    throw new Error(`Database ${DB_FILE} is malformed: expected an object`);
  }

  if (db.users === undefined) {
    db.users = {};
  } else if (db.users === null || typeof db.users !== "object" || Array.isArray(db.users)) {
    throw new Error(`Database ${DB_FILE} is malformed: "users" must be an object`);
  }

  return db;
}

export function saveDB(db) {
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;

  try {
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2));
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    try {
      fs.rmSync(tmpFile, { force: true });
    } catch (cleanupErr) {
      console.error(`Failed to remove temp file ${tmpFile}:`, cleanupErr);
    }
    throw new Error(`Failed to write database ${DB_FILE}: ${err.message}`, {
      cause: err
    });
  }
}
