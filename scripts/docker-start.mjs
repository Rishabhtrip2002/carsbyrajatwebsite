// Container entrypoint: prepare storage → apply schema → (first run) create admin → start Next.js
// → refresh pages that were prerendered from the empty build-time database → stay attached.
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const env = process.env;
const PORT = env.PORT || "3000";
const BASE = `http://127.0.0.1:${PORT}`;
const PRISMA_CLI = env.PRISMA_CLI || "node_modules/prisma/build/index.js";
const SERVER_ENTRY = env.SERVER_ENTRY || "server.js";
const log = (...a) => console.log("[start]", ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function run(args, label) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, args, { stdio: "inherit", env });
    p.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${label} failed (exit ${code})`))));
  });
}

// 1) Storage must exist and be writable by this (non-root) user.
const dbFile = (env.DATABASE_URL || "").startsWith("file:") ? env.DATABASE_URL.slice(5) : null;
const dirs = [dbFile && path.dirname(dbFile), env.UPLOAD_DIR, env.BACKUP_DIR].filter(Boolean);
for (const d of dirs) {
  try {
    fs.mkdirSync(d, { recursive: true });
    fs.accessSync(d, fs.constants.W_OK);
  } catch {
    console.error(`[start] Cannot write to ${d}. On the server run:  sudo chown -R 1000:1000 ./data`);
    process.exit(1);
  }
}

if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32) {
  console.error("[start] AUTH_SECRET is missing or shorter than 32 characters — admin login will not work. Set it in .env.");
}

// 2) Create/upgrade tables (safe: refuses changes that would drop data).
log("Applying database schema…");
await run([PRISMA_CLI, "db", "push", "--skip-generate", "--schema", "prisma/schema.prisma"], "prisma db push");

// 3) First admin account (skipped automatically once it exists).
if (env.SEED_ADMIN_EMAIL && env.SEED_ADMIN_PASSWORD) {
  await run(["prisma/seed.mjs"], "seed").catch((e) => console.error("[start]", e.message));
}

// 4) Start the server: PM2 cluster (several workers) when PM2 is installed, else a single process.
const serverEnv = { ...env, PORT, HOSTNAME: env.HOSTNAME || "0.0.0.0" };
const usePm2 = !!env.PM2_RUNTIME && fs.existsSync(env.PM2_RUNTIME) && env.PM2_INSTANCES !== "0";
let server;
if (usePm2) {
  const instances = Math.max(1, Math.floor(Number(env.PM2_INSTANCES)) || 2);
  serverEnv.PM2_INSTANCES = String(instances);
  log(`Starting Next.js with PM2 (${instances} workers)…`);
  server = spawn(process.execPath, [env.PM2_RUNTIME, "scripts/pm2.config.cjs"], { stdio: "inherit", env: serverEnv });
} else {
  serverEnv.PM2_INSTANCES = "1";
  log("Starting Next.js…");
  server = spawn(process.execPath, [SERVER_ENTRY], { stdio: "inherit", env: serverEnv });
}
let stopping = false;
for (const sig of ["SIGTERM", "SIGINT"]) {
  process.on(sig, () => {
    stopping = true;
    server.kill(sig);
  });
}
server.on("exit", (code, signal) => {
  if (!stopping) console.error(`[start] Next.js exited (code ${code}, signal ${signal})`);
  process.exit(code ?? 0);
});

// 5) Wait until healthy, then refresh build-time pages and warm the busiest ones.
let healthy = false;
for (let i = 0; i < 120 && !healthy; i++) {
  await sleep(500);
  healthy = await fetch(`${BASE}/api/health`).then((r) => r.ok, () => false);
}
if (!healthy) {
  console.error("[start] Server did not become healthy within 60s");
} else if (env.AUTH_SECRET && env.AUTH_SECRET.length >= 32) {
  const token = createHmac("sha256", env.AUTH_SECRET).update("cbr-startup-revalidate").digest("hex");
  const ok = await fetch(`${BASE}/api/revalidate`, { method: "POST", headers: { "x-revalidate-token": token } }).then((r) => r.ok, () => false);
  // Two passes: the first may still be answered from the stale build-time copy while it re-renders.
  for (let pass = 0; pass < 2; pass++) {
    for (const p of ["/", "/cars", "/contact", "/sell-your-car", "/about", "/sitemap.xml"]) {
      await fetch(BASE + p).then((r) => r.arrayBuffer(), () => null);
    }
    await sleep(1500);
  }
  log(ok ? "Pages refreshed from the live database. Ready." : "Ready (page refresh request failed — pages update within 10 min).");
}
