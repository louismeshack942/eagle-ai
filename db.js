import fs from "fs";

function dbFile() {
  return process.env.EAGLE_DB_FILE || "./eagle-db.json";
}

// Initialize DB file if not exists
if (!fs.existsSync(dbFile())) {
  fs.writeFileSync(dbFile(), JSON.stringify({ products: [] }, null, 2));
}

export function getDB() {
  return JSON.parse(fs.readFileSync(dbFile()));
}

export function saveDB(db) {
  fs.writeFileSync(dbFile(), JSON.stringify(db, null, 2));
}
