# VPS par Docker se chalana (Hostinger KVM 4)

Yeh guide shared VPS ke liye hai, jahan pehle se doosre projects chal rahe hain.
Ek container mein PM2 2 Next.js workers chalata hai (SQLite database + Cloudinary photos).
Database aur backups VPS ki disk par `./data` folder mein rehte hain, isliye container dobara banane par bhi kuch nahi mitta.

```
Visitor → Cloudflare (DNS + SSL + CDN) → Nginx on VPS (443, Origin Certificate)
                                            ├── pages: 10 sec cache   (Node par load nahi)
                                            ├── photos: disk cache     (Cloudinary se ek hi baar)
                                            └── Docker container 127.0.0.1:3010 → PM2 → 2 Next.js workers
```

## Load kaise sambhalta hai (4000 log ek saath online)

- **Cloudflare** JS/CSS/fonts aur photos India ke paas wale server se deta hai. Yeh requests VPS tak aati hi nahi.
- **Nginx page cache (10 sec):** ek page (jaise `/cars?budget=5-10`) 10 second mein zyada se zyada **ek baar** banta hai,
  chahe us waqt 1 visitor ho ya 4000. Test mein ~5,300 requests mein se sirf 3 Node tak pahunchi.
  Jab naya page ban raha hota hai, visitors ko pichhla wala turant mil jaata hai (wait nahi).
- **PM2 cluster (2 workers):** jo page cache mein nahi hai, use 2 CPU cores mil ke banate hain. Ek worker crash ho to doosra chalta rehta hai
  aur PM2 use turant dobara start karta hai. Admin ka edit dono workers tak turant pahunchta hai (`cache-handler.cjs`).
- **Admin** (logged-in) ko cache kabhi nahi milta, hamesha taaza data. Public visitors ko car edit **10 second ke andar** dikhta hai.
- **Sirf Cloudflare ka traffic** allow hai. VPS ka IP seedha kholne wale ko Nginx jawab hi nahi deta, to DDoS/bots Cloudflare par hi ruk jaate hain.

## Resources

| Cheez | Shuru mein (≤ 4000 online) | Note |
|---|---|---|
| RAM | container limit **1.5 GB** | Normal 600–800 MB (2 workers × ~300 MB + PM2) |
| CPU | **2 core** limit | Normal use 1 core se kam; peak / photo upload par 2 |
| Disk | **20 GB** rakh lo | App image ~450 MB + database + backups + Nginx cache (photos max 8 GB, pages 1 GB) |

`.env` mein: `PM2_INSTANCES`, `APP_MEMORY`, `APP_CPUS`.

**Traffic badhne par:**

| Ek saath online | PM2_INSTANCES | APP_MEMORY | APP_CPUS | Aur kya |
|---|---|---|---|---|
| ≤ 4000 | 2 | 1536m | 2 | Kuch nahi |
| 4000 – 8000 | 3 | 2304m | 3 | Cloudflare Pro (optional) |
| 10,000+ | 4 | 3g | 4 | Postgres + Redis par shift, alag VPS socho |

Badalne ke baad: `docker compose up -d` (rebuild ki zaroorat nahi).

## Photos: Cloudinary free plan

Har photo 4 sizes mein banti hai (480/800/1200/1600px WebP) ≈ **0.85 MB per photo**, 15 photos wali car ≈ **13 MB**.

Free plan = **25 credits / month**. 1 credit = 1 GB storage **ya** 1 GB download **ya** 1000 transformations (teeno milke).

- **Download:** visitors ko photo aapke domain (`/media/...`) se milti hai. App Cloudinary se ek baar laata hai, phir Nginx (VPS disk)
  aur Cloudflare copy rakhte hain. Isliye Cloudinary download ≈ har photo ek baar.
- **Transformations:** 0 (saare sizes humara server khud banata hai).
- **Storage:** asli kharcha yahi hai.

| Live cars | Cloudinary storage | Credits / month |
|---|---|---|
| 300 | ~4 GB | ~5–8 |
| 800 | ~10 GB | ~12–18 |
| 1200 | ~16 GB | ~18–24 ⚠️ |

**Safe limit ≈ 1000 live cars.** Bechi hui car delete karo to photos Cloudinary se bhi hat jaati hain.
Cloudinary Dashboard → **Usage** har hafte dekho.

---

## 1. VPS par ek baar ki setup

> **VPS par pehle se Docker projects chal rahe hain?** Docker dobara install **mat** karo (`get.docker.com` script
> Docker ko restart karti hai, jisse saare containers ruk jaate hain). Aur kabhi mat chalana:
> `docker system prune`, `docker image prune -a`, `docker network prune`, `docker volume prune`,
> ya kisi doosre folder mein `docker compose down`. Is project ke commands hamesha `/opt/carsbyrajat` ke andar se hi chalao.

```bash
# Docker sirf tab install karo jab `docker --version` kuch na dikhaye (yaani server par koi Docker project nahi hai)
# curl -fsSL https://get.docker.com | sh

# Code
sudo mkdir -p /opt/carsbyrajat && sudo chown $USER /opt/carsbyrajat
git clone https://github.com/Rishabhtrip2002/Carsbyrajatwebsite.git /opt/carsbyrajat
cd /opt/carsbyrajat

# Data folder (container user uid 1000 hai)
mkdir -p data && sudo chown -R 1000:1000 data
```

## 2. `.env` banao

```bash
cp .env.example .env
nano .env
```

Bharna hai:

- `AUTH_SECRET` → `openssl rand -hex 32` chala ke jo aaye woh paste karo
- `NEXT_PUBLIC_SITE_URL` → `https://aapkadomain.com`
- `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` → pehle admin ke liye (12+ characters). Pehli baar chalne ke baad password hata sakte ho.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` → Cloudinary Console → Settings → API Keys. B2 wale khaali chhodo.
- `APP_PORT=3010` → agar 3010 kisi aur project ne le rakha hai to badal do (`sudo ss -ltnp | grep 3010`).

`DATABASE_URL` aur `UPLOAD_DIR` ko mat chhedo, compose khud sahi set karta hai.

## 3. Container start

Pehle check (kuch badalta nahi, sirf padhta hai: port, RAM, disk, naam takraav, doosre projects):

```bash
bash deploy/docker/preflight.sh
```

✘ aaye to pehle woh theek karo.

```bash
docker compose up -d --build
docker compose logs -f        # "Starting Next.js with PM2 (2 workers)" … "Ready." dikhe to Ctrl+C
curl http://127.0.0.1:3010/api/health   # {"ok":true}
```

## 3b. Preview link (domain se pehle, Cloudflare Quick Tunnel)

Domain abhi nahi lagana ho to: `.env` mein `PREVIEW_TUNNEL=1` karo, phir

```bash
docker compose --profile preview up -d
docker compose logs tunnel | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com'
```

Yahi link sabko bhejo (HTTPS, Cloudflare ke through, admin bhi chalta hai). Nginx / SSL / DNS ki zaroorat nahi.
Dhyan rakho: tunnel container restart hone par **link badal jaata hai**, aur yeh testing ke liye hai (Google mein index nahi hota).
Live karte waqt: `docker compose --profile preview stop tunnel`, `.env` mein `PREVIEW_TUNNEL=0`, `docker compose up -d`, phir neeche steps 4–5.

## 4. Cloudflare: DNS + SSL

**a) Domain Cloudflare par:** Cloudflare → Add site → apne domain registrar (GoDaddy/Hostinger) mein nameservers Cloudflare wale lagao.

**b) DNS records** (dono ka **Proxy status = Proxied, orange cloud**):

| Type | Name | Content |
|---|---|---|
| A | `@` | VPS ka IP |
| CNAME | `www` | `aapkadomain.com` |

**c) Origin Certificate** (Cloudflare ↔ VPS ke beech SSL, 15 saal, renew ki tension nahi):

1. Cloudflare → SSL/TLS → **Origin Server** → **Create Certificate**
2. RSA (2048), hostnames: `aapkadomain.com`, `*.aapkadomain.com`, validity **15 years** → Create
3. VPS par dono save karo:
   ```bash
   sudo mkdir -p /etc/ssl/cloudflare
   sudo nano /etc/ssl/cloudflare/carsbyrajat.pem   # "Origin Certificate" wala text paste
   sudo nano /etc/ssl/cloudflare/carsbyrajat.key   # "Private Key" wala text paste (yeh dobara nahi dikhega)
   sudo chmod 600 /etc/ssl/cloudflare/carsbyrajat.key
   ```

**d) Cloudflare settings:**

| Jagah | Setting |
|---|---|
| SSL/TLS → Overview | **Full (strict)** |
| SSL/TLS → Edge Certificates | Always Use HTTPS **ON**, Minimum TLS **1.2**, Automatic HTTPS Rewrites **ON** |
| Speed → Optimization | HTTP/3 **ON**, Early Hints **ON**, **Rocket Loader OFF** (site tod deta hai) |
| Caching → Configuration | Caching level **Standard**, Browser Cache TTL **Respect Existing Headers** |
| Caching → Tiered Cache | Smart Tiered Caching **ON** |
| Scrape Shield | Email Address Obfuscation **OFF** (page ka HTML badal deta hai) |
| Security → Bots | Bot Fight Mode **ON** |

"Cache Everything" page rule **mat** lagao, page caching Nginx khud sambhalta hai (admin ka safe rehta hai).

## 5. Nginx

Nginx pehle se doosre projects ke liye chal raha hai, to sirf ek naya site file judega:

```bash
# Cloudflare IPs: asli visitor IP + "sirf Cloudflare" check
sudo cp deploy/docker/cloudflare-realip.conf /etc/nginx/conf.d/cloudflare-realip.conf

# Site
sudo cp deploy/docker/nginx.conf /etc/nginx/sites-available/carsbyrajat
sudo nano /etc/nginx/sites-available/carsbyrajat   # yourdomain.com (2 jagah), /opt/carsbyrajat, port badlo
sudo ln -s /etc/nginx/sites-available/carsbyrajat /etc/nginx/sites-enabled/
sudo chmod o+rx /opt /opt/carsbyrajat /opt/carsbyrajat/data

sudo nginx -t && sudo systemctl reload nginx       # -t fail ho to reload MAT karo, error batao
```

**4000 connections ke liye Nginx ki limit badhao** (`/etc/nginx/nginx.conf`, poore server par lagta hai, doosri sites ke liye bhi safe hai):

```nginx
worker_processes auto;
worker_rlimit_nofile 16384;        # top par, "events" se pehle

events {
    worker_connections 4096;       # Ubuntu default 768 hota hai
    multi_accept on;
}
```

phir `sudo nginx -t && sudo systemctl reload nginx`.

Certbot ki zaroorat **nahi**: SSL Cloudflare Origin Certificate se hai.

**Check:**

```bash
curl -sI https://aapkadomain.com | grep -i x-cache      # 2-3 baar: MISS → HIT
curl -sI -H "Host: aapkadomain.com" http://VPS_IP       # "Empty reply" = Cloudflare ke bina direct access band ✔
```

## 6. Roz ka backup

```bash
crontab -e
# raat 3 baje:
0 3 * * * docker exec carsbyrajat node scripts/backup.mjs >> /opt/carsbyrajat/data/backup.log 2>&1
```

Isme database (saari car details, leads) aata hai. Cloudinary wali photos Cloudinary par hi rehti hain.
Backups `data/backups/` mein bante hain. Purane folder kabhi kabhi delete karte raho.
VPS ke bahar copy (zaroori): `rclone` se `data/backups` ko Google Drive / B2 par sync karo.

## 7. Update (naya code daalna)

```bash
cd /opt/carsbyrajat && bash deploy/docker/update.sh
```

Pehle backup, phir `git pull`, naya image build, container restart. Restart ke 5–10 second mein Nginx cache wale pages dikhata rehta hai.

## PM2 / container commands

```bash
docker exec carsbyrajat node /opt/pm2/node_modules/pm2/bin/pm2 status    # workers, RAM, restarts
docker exec carsbyrajat node /opt/pm2/node_modules/pm2/bin/pm2 reload all  # bina downtime workers restart
docker stats carsbyrajat                                                 # container RAM/CPU
docker compose logs --tail 100                                           # logs
```

## Problem aaye to

| Dikkat | Kya karo |
|---|---|
| `not writable` error logs mein | `sudo chown -R 1000:1000 /opt/carsbyrajat/data` |
| Login par "AUTH_SECRET is missing" | `.env` mein AUTH_SECRET daalo, `docker compose up -d` |
| Cloudflare error **521/522** | Container chal raha hai? `curl 127.0.0.1:3010/api/health`; Nginx reload hua? |
| Cloudflare error **525/526** | Origin certificate ki files/path galat, ya SSL mode Full (strict) nahi |
| 502 Bad Gateway | `docker compose ps`, `docker compose logs --tail 50`; port `.env` aur nginx mein same hai? |
| Site par edit 10 sec baad dikhta hai | Normal hai (public page cache). Admin ko turant dikhta hai |
| Photo upload "too large" | nginx mein `client_max_body_size` badhao |
| Workers baar baar restart | `pm2 status` dekho; RAM kam ho to `APP_MEMORY` badhao ya `PM2_MAX_MEMORY=800M` |
