# Cars By Rajat — Website + Admin Dashboard

Premium used-car dealer website for **Cars By Rajat (Nagpur)** with a full admin dashboard.

- **Public site:** home (hero, quick search, featured cars, budget/type browse, why us, sell CTA, Instagram, enquiry, FAQ), car listing with filters, car detail with gallery + EMI + enquiry, Sell Your Car, About, Contact, Privacy Policy, Terms, custom 404.
- **Enquiry flow:** user picks the car from a dropdown (or "help me choose"), enters name + mobile, done. After submit they can continue on WhatsApp with a pre-filled message.
- **Admin (`/admin`):** dashboard (KPIs, 30-day enquiry chart, lead pipeline, most-viewed cars), cars (add / edit / photos / reorder / cover / status / featured / delete), enquiries (status, notes, call/WhatsApp buttons, CSV export), site settings (phone, WhatsApp, email, address, map, hours, Instagram), team & roles, password change, error monitoring + audit log.

Stack: Next.js 15 (App Router) · React 19 · Tailwind CSS 4 · Prisma + SQLite · sharp (image processing).

---

## Run locally

```bash
npm install
cp .env.example .env        # then fill AUTH_SECRET and SEED_ADMIN_PASSWORD
npx prisma db push
npm run db:seed             # creates the first admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD
npm run build && npm start  # http://localhost:3000  — admin at /admin
```

Add vehicles through the admin panel at `/admin/cars/new`. The committed demo inventory is intentionally empty.

Regenerate logo / favicon / OG / hero images after changing `assets/`: `npm run assets`.

---

## Deploy (Ubuntu VPS — recommended)

**Full beginner-friendly walkthrough: [DEPLOY.md](DEPLOY.md)** (DNS, server hardening, PM2, Nginx, HTTPS, backups, updates). Quick version below.

100,000 visits/month is ~3,300/day; one small VPS (1–2 vCPU, 2 GB RAM) handles this easily because public pages are cached (ISR) and photos are pre-compressed WebP with 1-year browser caching.

```bash
# 1. Server setup
sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
sudo npm i -g pm2

# 2. App
cd /var/www && git clone <your-repo> carsbyrajat && cd carsbyrajat
npm ci
cp .env.example .env && nano .env   # set real values (see below)
npx prisma db push
npm run db:seed
npm run build
pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
```

`.env` on the server:

| Key | Value |
|---|---|
| `DATABASE_URL` | `file:../storage/carsbyrajat.db` |
| `AUTH_SECRET` | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `NEXT_PUBLIC_SITE_URL` | `https://yourdomain.com` (enables HTTPS redirect + HSTS) |
| `NEXT_PUBLIC_GA_ID` | Google Analytics 4 ID, e.g. `G-XXXXXXX` (loads only after cookie consent) |
| `UPLOAD_DIR` | `./storage/uploads` |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | first admin login (change the password after first login) |

> `NEXT_PUBLIC_*` values are baked in at build time — run `npm run build` again after changing them.

Nginx (`/etc/nginx/sites-available/carsbyrajat`):

```nginx
server {
  server_name yourdomain.com www.yourdomain.com;
  client_max_body_size 60M;           # car photo uploads
  gzip on; gzip_types text/css application/javascript application/json image/svg+xml;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Real-IP $remote_addr;
  }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/carsbyrajat /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com   # free HTTPS + auto-renew + http→https redirect
```

### Backups

`npm run backup` writes a consistent DB snapshot + all photos to `backups/` (keeps last 14). Schedule daily and copy off-server:

```bash
crontab -e
0 3 * * * cd /var/www/carsbyrajat && npm run backup >> backups/backup.log 2>&1
```

Restore: stop the app, copy `backups/<date>/carsbyrajat.db` to `storage/carsbyrajat.db` and `backups/<date>/uploads` to `storage/uploads`, start the app.

---

## Security built in

- Admin auth: bcrypt (cost 12) passwords, signed httpOnly session cookie (12 h), instant session revocation (disable user / change password), login rate limit (5 per email / 10 per IP per 15 min), audit log.
- Roles: **Admin** (everything) and **Editor** (cars + enquiries; no settings, users or deletions). Checked on every server action, not just in the UI.
- CSRF: Next.js server actions verify Origin; custom API routes require a same-origin `Origin` header; cookie is `SameSite=Lax`.
- XSS: React escaping everywhere, strict Content-Security-Policy, JSON-LD escaped.
- SQL injection: all queries go through Prisma (parameterised).
- Uploads: decoded and re-encoded by sharp (not trusted by extension), EXIF stripped, size-limited, random filenames, strict filename whitelist when serving.
- Spam: honeypot field, minimum fill time, per-IP rate limit, duplicate-submit guard.
- Headers: CSP, HSTS (when https), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy. `/admin` and `/api` are `noindex`.
- Secrets only in `.env` (git-ignored); nothing secret is shipped to the browser.
- Errors: server errors (`instrumentation.ts`) and browser errors are stored and visible in **Admin → Errors & activity**.

## Before going live — checklist

- [ ] Set the real domain in `NEXT_PUBLIC_SITE_URL`, rebuild.
- [ ] Admin → Site settings: confirm phone/WhatsApp, add **email, full showroom address, Google Maps link, working hours** (these were not publicly available, so they are hidden until you fill them).
- [ ] Change the admin password (Admin → My account) and add team members as Editors.
- [ ] Add real cars with photos.
- [ ] Create a GA4 property, put the ID in `NEXT_PUBLIC_GA_ID`, rebuild.
- [ ] Google Search Console: verify the domain and submit `https://yourdomain.com/sitemap.xml`.
- [ ] Set up the daily backup cron and an off-server copy.
- [ ] Have the Privacy Policy and Terms reviewed by your legal advisor.
