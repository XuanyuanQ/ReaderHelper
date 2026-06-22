import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export function createLocalDb(dbPath) {
  return {
    async read() {
      try {
        return normalizeDb(JSON.parse(await readFile(dbPath, "utf8")));
      } catch {
        return normalizeDb({});
      }
    },

    async write(db) {
      await mkdir(path.dirname(dbPath), { recursive: true });
      await writeFile(dbPath, `${JSON.stringify(normalizeDb(db), null, 2)}\n`, "utf8");
    },

    async mutate(mutator) {
      const db = await this.read();
      const result = await mutator(db);
      await this.write(db);
      return result;
    },
  };
}

export function newId(prefix) {
  return `${prefix}_${crypto.randomUUID()}`;
}

function normalizeDb(db) {
  return {
    passages: Array.isArray(db.passages) ? db.passages : [],
    helpSessions: Array.isArray(db.helpSessions) ? db.helpSessions : [],
    messages: Array.isArray(db.messages) ? db.messages : [],
    understandingChecks: Array.isArray(db.understandingChecks) ? db.understandingChecks : [],
    memoryCards: Array.isArray(db.memoryCards) ? db.memoryCards : [],
    images: Array.isArray(db.images) ? db.images : [],
    settings: db.settings || {},
  };
}
