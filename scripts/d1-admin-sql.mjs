// Writes d1/admin.sql: an INSERT for the first ADMIN user, from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in .env.
// Usage: node scripts/d1-admin-sql.mjs   → then run d1/admin.sql in the D1 console. Never commit d1/admin.sql.
import bcrypt from "bcryptjs";
import fs from "node:fs";
import { randomBytes } from "node:crypto";

if (fs.existsSync(".env")) {
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const email = (process.env.SEED_ADMIN_EMAIL || "").toLowerCase().trim();
const password = process.env.SEED_ADMIN_PASSWORD || "";
if (!email || password.length < 10) {
  console.error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 10 chars) in .env");
  process.exit(1);
}

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const hash = await bcrypt.hash(password, 12);
const sql = `INSERT INTO "User" ("id","name","email","passwordHash","role","active","tokenVersion","createdAt","updatedAt")
VALUES (${q("c" + randomBytes(12).toString("hex"))}, 'Rajat', ${q(email)}, ${q(hash)}, 'ADMIN', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
`;
fs.mkdirSync("d1", { recursive: true });
fs.writeFileSync("d1/admin.sql", sql);
console.log(`Wrote d1/admin.sql for ${email}`);
