import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(resolve(root, "server/package.json"));
const Database = require("better-sqlite3");
const { scryptSync, randomBytes } = await import("node:crypto");

const email = (process.argv[2] ?? "").trim().toLowerCase();
const password = process.argv[3] ?? "";

if (!email || password.length < 8) {
  console.error("Usage: node scripts/set-password.mjs <email> <password-min-8>");
  process.exit(1);
}

const KEY_LEN = 64;
const N = 16384;
const R = 8;
const P = 1;
const salt = randomBytes(16).toString("base64url");
const derived = scryptSync(password, salt, KEY_LEN, { N, r: R, p: P });
const passwordHash = `scrypt$${N}$${R}$${P}$${salt}$${derived.toString("base64url")}`;

const dbPath = resolve(root, "data/runtime/app.db");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

const user = db
  .prepare("SELECT id, email, display_name, role FROM users WHERE email = ?")
  .get(email);

if (!user) {
  console.error(`No user found for ${email}`);
  db.close();
  process.exit(1);
}

db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, user.id);
db.pragma("wal_checkpoint(TRUNCATE)");
db.close();

console.log(`Password updated for ${user.email} (${user.display_name}, ${user.role}).`);
console.log(`Database: ${dbPath}`);
