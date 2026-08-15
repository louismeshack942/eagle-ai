import fs from "fs";
import os from "os";
import path from "path";

process.env.NODE_ENV = "test";

let counter = 0;

// Points the modules under test at a throwaway DB file, optionally seeded with `contents`.
export function useDB(contents) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eagle-ai-test-"));
  const dbFile = path.join(dir, "eagle-db.json");

  if (contents !== undefined) {
    fs.writeFileSync(dbFile, contents);
  }

  process.env.EAGLE_DB_FILE = dbFile;

  return dbFile;
}

// Loads a fresh copy of a module so its import-time side effects run again
// (module state is cached per URL, so the query string busts the cache).
export async function reimport(specifier, contents) {
  const dbFile = useDB(contents);
  const module = await import(`${specifier}?case=${counter++}`);

  return { module, dbFile };
}

export function readDB(dbFile) {
  return JSON.parse(fs.readFileSync(dbFile, "utf8"));
}

// Keeps import-time side effects of the modules under test away from the
// repository's own database file.
useDB();

export async function startServer(app) {
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, () => resolve(listener));
  });

  const { port } = server.address();

  return {
    request(pathname, options) {
      return fetch(`http://127.0.0.1:${port}${pathname}`, options);
    },
    postJSON(pathname, body) {
      return fetch(`http://127.0.0.1:${port}${pathname}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
    },
    close() {
      return new Promise((resolve) => server.close(resolve));
    }
  };
}
