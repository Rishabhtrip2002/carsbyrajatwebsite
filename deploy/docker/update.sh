#!/usr/bin/env bash
# Pull the latest code and redeploy the container.
# Usage (on the server, in the repo folder):  bash deploy/docker/update.sh
set -euo pipefail
cd "$(dirname "$0")/../.."

if docker ps --format '{{.Names}}' | grep -qx carsbyrajat; then
  echo "→ Backing up database + photos first"
  docker exec carsbyrajat node scripts/backup.mjs
fi

echo "→ Pulling latest code"
git pull --ff-only

echo "→ Building the new image (the site keeps running meanwhile)"
docker compose build

echo "→ Restarting with the new image (~10–20 s)"
docker compose up -d

echo "→ Removing this project's old images (other projects' images are not touched)"
docker image prune -f --filter "label=project=carsbyrajat" >/dev/null

echo "✓ Deployed. Follow startup with: docker compose logs -f --tail 50"
