import fs from "fs";

const DB_FILE = "./eagle-db.json";
const EMPTY_DB = { users: {}, products: [] };

const newUser = () => ({
  products: [],
  history: [],
  plan: "free",
  usage: 0
});

if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify(EMPTY_DB, null, 2));
}

export function getDB() {
  try {
    const db = JSON.parse(fs.readFileSync(DB_FILE));
    return { ...EMPTY_DB, ...db };
  } catch {
    return { ...EMPTY_DB };
  }
}

export function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

export function getUser(username) {
  const db = getDB();

  if (!db.users[username]) {
    db.users[username] = newUser();
    saveDB(db);
  }

  return db.users[username];
}

// Reads the user, applies `mutate`, and persists the result.
export function updateUser(username, mutate) {
  const db = getDB();
  const user = db.users[username] || newUser();

  mutate(user);

  db.users[username] = user;
  saveDB(db);

  return user;
}
