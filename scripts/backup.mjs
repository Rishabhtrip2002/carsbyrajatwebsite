// Daily backup: consistent SQLite snapshot (VACUUM INTO) + uploaded photos.
// Keeps the last 14 backups. Schedule with cron:  0 3 * * *  cd /var/www/carsbyrajat && npm run backup
// Copy the backups folder off-server too (e.g. rclone to Google Drive / S3).
import { PrismaClient } from "@prisma/client";
import fs from "node:fs/promises";
import path from "node:path";

if (await fs.stat(".env").catch(() => null)) {
  for (const line of (await fs.readFile(".env", "utf8")).split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const KEEP = 14;
const root = path.resolve(process.env.BACKUP_DIR || "backups");
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const dir = path.join(root, stamp);
await fs.mkdir(dir, { recursive: true });

const prisma = new PrismaClient();
const dbFile = path.join(dir, "carsbyrajat.db").replace(/\\/g, "/").replace(/'/g, "''");
await prisma.$executeRawUnsafe(`VACUUM INTO '${dbFile}'`);
await prisma.$disconnect();

// Photos never change once written, so each backup hard-links files already in the previous
// backup (no extra disk) and copies only new ones. Every backup folder is still complete.
const uploads = path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
const previous = (await fs.readdir(root)).filter((d) => d < stamp).sort().pop();
const prevUploads = previous ? path.join(root, previous, "uploads") : null;
const destUploads = path.join(dir, "uploads");
await fs.mkdir(destUploads, { recursive: true });
let copied = 0, linked = 0;
for (const name of await fs.readdir(uploads).catch(() => [])) {
  const src = path.join(uploads, name);
  const dst = path.join(destUploads, name);
  const st = await fs.stat(src).catch(() => null);
  if (!st?.isFile()) continue;
  const old = prevUploads && (await fs.stat(path.join(prevUploads, name)).catch(() => null));
  if (old && old.size === st.size) {
    try {
      await fs.link(path.join(prevUploads, name), dst);
      linked++;
      continue;
    } catch {} // different filesystem etc. → fall back to a copy
  }
  await fs.copyFile(src, dst);
  copied++;
}

const all = (await fs.readdir(root)).sort();
for (const old of all.slice(0, Math.max(0, all.length - KEEP))) await fs.rm(path.join(root, old), { recursive: true, force: true });
console.log(`Backup written to ${dir} (photos: ${copied} new, ${linked} unchanged)`);
