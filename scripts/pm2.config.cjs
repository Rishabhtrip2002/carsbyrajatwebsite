// PM2 inside the Docker container (started by scripts/docker-start.mjs via pm2-runtime).
// Cluster mode runs PM2_INSTANCES copies of the Next.js server on the same port, so page renders
// use more than one CPU core and a crashed worker is replaced while the others keep serving.
// Admin edits reach every worker through cache-handler.cjs; rate limits are split per worker.
const instances = Math.max(1, Math.floor(Number(process.env.PM2_INSTANCES)) || 2);

module.exports = {
  apps: [
    {
      name: "carsbyrajat",
      cwd: __dirname + "/..",
      script: "server.js",
      exec_mode: "cluster",
      instances,
      // A worker that grows past this (leak, huge upload) is restarted gracefully; the others keep serving.
      max_memory_restart: process.env.PM2_MAX_MEMORY || "600M",
      kill_timeout: 10000,
      listen_timeout: 30000,
      exp_backoff_restart_delay: 200,
      max_restarts: 50,
      merge_logs: true,
      env: { PM2_INSTANCES: String(instances) },
    },
  ],
};
