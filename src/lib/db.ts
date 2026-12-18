import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Vercel has a read-only disk: run the demo snapshot from a writable /tmp copy (resets on cold start).
function demoDbUrl() {
  if (!process.env.VERCEL) return undefined;
  const dst = path.join(os.tmpdir(), `carsbyrajat-demo-${process.env.VERCEL_GIT_COMMIT_SHA || "empty-inventory-v1"}.db`);
  if (!fs.existsSync(dst)) fs.copyFileSync(path.join(process.cwd(), "demo", "carsbyrajat.db"), dst);
  return `file:${dst.replace(/\\/g, "/")}`;
}

const g = globalThis as unknown as { prisma?: PrismaClient; tuned?: boolean };
export const prisma = g.prisma ?? new PrismaClient({ datasourceUrl: demoDbUrl() });
if (process.env.NODE_ENV !== "production") g.prisma = prisma;

/** SQLite pragmas for concurrent reads + durability (WAL). Safe to call repeatedly. */
export async function tuneDb() {
  if (g.tuned || !process.env.DATABASE_URL?.startsWith("file:")) return;
  g.tuned = true;
  try {
    await prisma.$queryRawUnsafe("PRAGMA journal_mode=WAL;");
    await prisma.$queryRawUnsafe("PRAGMA busy_timeout=5000;");
  } catch {}
}
