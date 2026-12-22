# syntax=docker/dockerfile:1.7
# Cars By Rajat — production image (Next.js standalone + SQLite + local photo storage).
# Build & run:  docker compose up -d --build      (see DOCKER.md)

ARG NODE_VERSION=22

# ── base: Debian slim (glibc) so sharp/libvips and the Prisma engine work without extra setup ──
FROM node:${NODE_VERSION}-bookworm-slim AS base
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1
# Lets update.sh clean up only THIS project's old images (other projects on the VPS are never touched).
LABEL project=carsbyrajat

# ── deps: install exactly what package-lock.json pins ──
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

# ── builder: compile against a throwaway empty database (real data is refreshed on first start) ──
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* values are baked into the browser bundle at build time.
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_GA_ID=""
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} \
    NEXT_PUBLIC_GA_ID=${NEXT_PUBLIC_GA_ID} \
    NEXT_OUTPUT=standalone \
    NEXT_COMPRESS=false \
    DATABASE_URL=file:/tmp/build.db \
    NEXT_BUILD_CPUS=2 \
    NODE_OPTIONS=--max-old-space-size=2048
# NEXT_BUILD_CPUS / heap cap: the build uses at most 2 cores and ~2.5 GB, so other projects on the VPS stay responsive.
RUN npx prisma generate \
 && npx prisma db push --skip-generate \
 && npx next build

# ── prisma-cli: the CLI (same version as the client) for `db push` at container start ──
FROM base AS prisma-cli
COPY --from=deps /app/node_modules/prisma/package.json /tmp/prisma.json
WORKDIR /opt/prisma
RUN --mount=type=cache,target=/root/.npm \
    npm init -y >/dev/null \
 && npm install --omit=dev --no-audit --no-fund "prisma@$(node -p "require('/tmp/prisma.json').version")"

# ── pm2: process manager that runs several Next.js workers (cluster mode) ──
FROM base AS pm2
WORKDIR /opt/pm2
RUN --mount=type=cache,target=/root/.npm \
    npm init -y >/dev/null \
 && npm install --omit=dev --no-audit --no-fund pm2@6

# ── runner: small, non-root ──
FROM base AS runner
WORKDIR /app
# Memory tuning for a shared VPS: cap the JS heap (per worker), reduce glibc malloc arenas, limit libvips threads.
# PM2_INSTANCES = number of Next.js workers (override in .env); each normally uses 200–300 MB.
ENV NODE_ENV=production \
    PM2_RUNTIME=/opt/pm2/node_modules/pm2/bin/pm2-runtime \
    PM2_INSTANCES=2 \
    PM2_HOME=/tmp/.pm2 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_COMPRESS=false \
    DATABASE_URL=file:/data/db/carsbyrajat.db \
    UPLOAD_DIR=/data/media \
    BACKUP_DIR=/data/backups \
    PRISMA_CLI=/opt/prisma/node_modules/prisma/build/index.js \
    NODE_OPTIONS=--max-old-space-size=384 \
    MALLOC_ARENA_MAX=2 \
    VIPS_CONCURRENCY=2

COPY --from=prisma-cli /opt/prisma /opt/prisma
COPY --from=pm2 /opt/pm2 /opt/pm2
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
# Make sure the native pieces are present even if file tracing missed one.
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=builder /app/node_modules/sharp ./node_modules/sharp
COPY --from=builder /app/node_modules/@img ./node_modules/@img
# Used by prisma/seed.mjs (the app itself has it bundled, so file tracing skips it).
COPY --from=builder /app/node_modules/bcryptjs ./node_modules/bcryptjs
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/cache-handler.cjs ./cache-handler.cjs

RUN mkdir -p /data && chown node:node /data /app/.next
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "scripts/docker-start.mjs"]
