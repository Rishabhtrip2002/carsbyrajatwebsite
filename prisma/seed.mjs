// Creates the first ADMIN user from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in .env.
// Usage: npm run db:seed
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "node:fs";

// tiny .env loader (no dependency)
if (fs.existsSync(".env")) {
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const prisma = new PrismaClient();
const email = (process.env.SEED_ADMIN_EMAIL || "").toLowerCase().trim();
const password = process.env.SEED_ADMIN_PASSWORD || "";

if (!email || password.length < 10) {
  console.error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 10 chars) in .env");
  process.exit(1);
}

const existing = await prisma.user.findUnique({ where: { email } });
if (existing) {
  console.log(`Admin ${email} already exists — skipping.`);
} else {
  await prisma.user.create({
    data: { name: "Rajat", email, role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) },
  });
  console.log(`Created admin ${email}`);
}
await prisma.$disconnect();
