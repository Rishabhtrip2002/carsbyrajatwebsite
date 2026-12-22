// Next.js cache handler for running several server processes (PM2 cluster) on one machine.
//
// Next keeps "tag X was revalidated at time T" only in each process's memory. With 2+ PM2 workers,
// an admin edit handled by worker A would leave worker B serving the old car data until its
// 10-minute timer ran out. This handler is Next's own file-system cache plus one addition: every
// revalidation is appended to a small shared log file, and each worker reads new lines from it
// (at most every 200 ms) before answering from cache. So all workers drop the old copy together.
//
// Enabled only for the Docker/standalone build (see next.config.ts).
const fs = require("node:fs");
const path = require("node:path");
const FileSystemCache = require("next/dist/server/lib/incremental-cache/file-system-cache").default;
const { tagsManifest } = require("next/dist/server/lib/incremental-cache/tags-manifest.external");

const CHECK_EVERY_MS = 200;
let logFile = null;
let offset = 0;
let partial = "";
let lastCheck = 0;

function applyLines(text) {
  const lines = (partial + text).split("\n");
  partial = lines.pop() ?? "";
  for (const line of lines) {
    if (!line) continue;
    try {
      const [tag, at] = JSON.parse(line);
      if (typeof tag === "string" && Number.isFinite(at) && !(tagsManifest.get(tag) >= at)) tagsManifest.set(tag, at);
    } catch {}
  }
}

/** Read lines other workers appended since our last look. */
function sync(force) {
  const now = Date.now();
  if (!logFile || (!force && now - lastCheck < CHECK_EVERY_MS)) return;
  lastCheck = now;
  let size;
  try {
    size = fs.statSync(logFile).size;
  } catch {
    return; // nothing revalidated yet
  }
  if (size < offset) {
    offset = 0; // file was replaced (new deploy)
    partial = "";
  }
  if (size === offset) return;
  const fd = fs.openSync(logFile, "r");
  try {
    const buf = Buffer.alloc(size - offset);
    const read = fs.readSync(fd, buf, 0, buf.length, offset);
    offset += read;
    applyLines(buf.subarray(0, read).toString("utf8"));
  } finally {
    fs.closeSync(fd);
  }
}

module.exports = class SharedTagsCache extends FileSystemCache {
  constructor(ctx) {
    super(ctx);
    // Next creates a handler per request; the shared state above is set up once per process.
    if (!logFile && ctx.serverDistDir) {
      logFile = process.env.CACHE_TAGS_FILE || path.join(ctx.serverDistDir, "..", "cache", "shared-tags.log");
      fs.mkdirSync(path.dirname(logFile), { recursive: true });
      sync(true);
    }
  }

  async revalidateTag(...args) {
    let [tags] = args;
    tags = typeof tags === "string" ? [tags] : tags || [];
    if (tags.length === 0) return;
    const at = Date.now();
    for (const tag of tags) tagsManifest.set(tag, at);
    if (!logFile) return;
    // One small appendFile is atomic on Linux, so workers never see half-written lines from each other.
    fs.appendFileSync(logFile, tags.map((t) => JSON.stringify([t, at])).join("\n") + "\n");
  }

  async get(...args) {
    sync(false);
    return super.get(...args);
  }
};
