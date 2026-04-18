import fs from "fs";

const DB_FILE = "./eagle-db.json";

// Initialize DB file if not exists
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({ products: [] }, null, 2));
}

export function getDB() {
  return JSON.parse(fs.readFileSync(DB_FILE));
}

export function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}
