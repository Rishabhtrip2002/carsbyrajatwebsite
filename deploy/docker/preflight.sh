#!/usr/bin/env bash
# Read-only checks before the FIRST deploy on a VPS that already runs other Docker projects.
# It changes nothing: no installs, no restarts, no container/image/network changes.
# Usage (in the repo folder on the server):  bash deploy/docker/preflight.sh
set -uo pipefail
cd "$(dirname "$0")/../.."

ok()   { printf '  \033[32m✔\033[0m %s\n' "$*"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$*"; WARN=$((WARN+1)); }
bad()  { printf '  \033[31m✘\033[0m %s\n' "$*"; BAD=$((BAD+1)); }
WARN=0; BAD=0

PORT=$(grep -E '^APP_PORT=' .env 2>/dev/null | tail -1 | cut -d= -f2 | tr -d '"[:space:]')
PORT=${PORT:-3010}

echo "1) Docker"
if command -v docker >/dev/null 2>&1; then
  ok "docker $(docker version --format '{{.Server.Version}}' 2>/dev/null || echo '?') is installed — do NOT reinstall it (that restarts every container)"
else
  bad "docker not found (only on a server with no other Docker projects is it safe to install it now)"
fi
if docker compose version >/dev/null 2>&1; then ok "docker compose plugin: $(docker compose version --short 2>/dev/null)"; else bad "docker compose plugin missing (install the docker-compose-plugin package; it does not restart Docker)"; fi

echo "2) Names this project uses (must be free or already ours)"
for n in carsbyrajat carsbyrajat-tunnel; do
  if docker ps -a --format '{{.Names}}' | grep -qx "$n"; then
    proj=$(docker inspect -f '{{ index .Config.Labels "com.docker.compose.project" }}' "$n" 2>/dev/null)
    if [ "$proj" = "carsbyrajat" ]; then ok "container $n exists and belongs to this project"; else bad "container name $n is used by another project ($proj)"; fi
  else ok "container name $n is free"; fi
done
if docker compose ls -a 2>/dev/null | awk 'NR>1{print $1}' | grep -qx carsbyrajat; then
  dir=$(docker compose ls -a --format json 2>/dev/null | grep -o '"Name":"carsbyrajat"[^}]*' | grep -o '"ConfigFiles":"[^"]*"' | cut -d'"' -f4)
  case "$dir" in "$(pwd)"/*|"") ok "compose project 'carsbyrajat' is this folder";; *) bad "compose project name 'carsbyrajat' is already used by $dir";; esac
else ok "compose project name 'carsbyrajat' is free"; fi

echo "3) Port 127.0.0.1:$PORT (APP_PORT in .env)"
if ss -ltnH 2>/dev/null | awk '{print $4}' | grep -Eq "(^|:|\])$PORT\$"; then
  owner=$(docker ps --format '{{.Names}} {{.Ports}}' | grep -E ":$PORT->" | awk '{print $1}')
  if [ "$owner" = "carsbyrajat" ]; then ok "port $PORT is ours"; else bad "port $PORT is already in use${owner:+ by $owner} → set another APP_PORT in .env (e.g. 3020)"; fi
else ok "port $PORT is free"; fi

echo "4) Memory (this project needs up to ~1.7 GB: app 1.5 GB + tunnel 128 MB; the first build needs ~2.5 GB for a few minutes)"
avail=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)
swap=$(awk '/SwapFree/{print int($2/1024)}' /proc/meminfo)
if [ "$avail" -ge 3000 ]; then ok "available RAM ${avail} MB (swap free ${swap} MB)"
elif [ "$avail" -ge 1800 ]; then warn "available RAM ${avail} MB — enough to run, but build at a quiet hour (or lower APP_MEMORY / PM2_INSTANCES=1)"
else bad "available RAM only ${avail} MB — other projects could slow down; free memory or use PM2_INSTANCES=1 and APP_MEMORY=768m"; fi

echo "5) Disk (needs ~6 GB now: image + build cache; photos are on Cloudinary)"
free_gb=$(df -BG --output=avail "$(docker info --format '{{.DockerRootDir}}' 2>/dev/null || echo /var/lib/docker)" 2>/dev/null | tail -1 | tr -dc '0-9')
if [ "${free_gb:-0}" -ge 15 ]; then ok "free disk ${free_gb} GB"; elif [ "${free_gb:-0}" -ge 6 ]; then warn "free disk ${free_gb} GB — OK for now, keep an eye on it"; else bad "free disk ${free_gb:-?} GB — too little"; fi

echo "6) CPU load right now"
read -r l1 _ < /proc/loadavg; cores=$(nproc)
ok "load ${l1} on ${cores} cores (the build is capped at 2 cores)"

echo "7) Other projects on this server (left untouched)"
docker ps --format '  • {{.Names}}  ({{.Status}})  {{.Ports}}' | grep -v -E '  • carsbyrajat(-tunnel)? ' || echo "  (none)"

echo "8) Who serves ports 80/443 (matters only later, for the real domain)"
web=$(ss -ltnpH 2>/dev/null | awk '$4 ~ /:(80|443)$/ {print $4, $6}')
if [ -n "$web" ]; then echo "$web" | sed 's/^/  • /'; else echo "  • nothing (preview tunnel does not need them)"; fi

echo "9) .env"
if [ -f .env ]; then
  for k in AUTH_SECRET NEXT_PUBLIC_SITE_URL CLOUDINARY_CLOUD_NAME CLOUDINARY_API_KEY CLOUDINARY_API_SECRET; do
    v=$(grep -E "^$k=" .env | tail -1 | cut -d= -f2- | tr -d '"')
    if [ -n "$v" ]; then ok "$k is set"; else bad "$k is empty"; fi
  done
  secret=$(grep -E '^AUTH_SECRET=' .env | tail -1 | cut -d= -f2- | tr -d '"')
  [ "${#secret}" -ge 32 ] || bad "AUTH_SECRET is shorter than 32 characters"
  grep -qE '^PREVIEW_TUNNEL=1' .env && ok "PREVIEW_TUNNEL=1 (preview link mode)" || warn "PREVIEW_TUNNEL is not 1 — set it for the trycloudflare preview link"
else bad ".env not found — run: cp .env.example .env && nano .env"; fi

echo
if [ "$BAD" -gt 0 ]; then echo "✘ $BAD problem(s) — fix them before deploying. Nothing was changed."; exit 1
elif [ "$WARN" -gt 0 ]; then echo "! $WARN warning(s) — read them, then you can deploy. Nothing was changed."
else echo "✔ All clear — safe to deploy. Nothing was changed."; fi
