# Deploy Cars By Rajat on a VPS — step by step

> **Shared VPS with Docker?** Use [DOCKER.md](DOCKER.md) instead. This guide is the non-Docker (PM2) setup.

This takes about **45–60 minutes** the first time. Every command is copy-paste. Lines starting with `#` are notes.

**You need:**
- A VPS with **Ubuntu 24.04 or 22.04**, at least **1 vCPU and 2 GB RAM** (for example a Hostinger KVM 1 or KVM 2, DigitalOcean, or AWS Lightsail). With 1 GB RAM you must add swap (step 3).
- A domain such as `carsbyrajat.com`, and access to its DNS settings.
- A GitHub account (recommended), or WinSCP/`scp` to copy files.

Replace `yourdomain.com` and `YOUR_SERVER_IP` everywhere below.

---

## 1. Point the domain to the server

In your domain's DNS panel (Hostinger hPanel → Domains → DNS, GoDaddy, or Cloudflare), add these records:

| Type | Name | Value |
|---|---|---|
| A | `@` | `YOUR_SERVER_IP` |
| A | `www` | `YOUR_SERVER_IP` |

DNS can take from 5 minutes to a few hours to update. You can keep working on the next steps while it does.

---

## 2. Get the code onto GitHub (from your PC)

Run this in `D:\cars by rajat`. `.gitignore` already excludes `.env`, the database, uploads and backups.

```bash
git init
git add .
git commit -m "Cars By Rajat website"
```

On github.com, create a **private** repository named `carsbyrajat` (with no README), then run:

```bash
git remote add origin https://github.com/YOUR_USERNAME/carsbyrajat.git
git branch -M main
git push -u origin main
```

> If you don't want to use GitHub: upload the folder with WinSCP to `/var/www/carsbyrajat`, but **skip `node_modules`, `.next`, `storage`, `backups` and `.env`**. Windows builds of these won't run on Linux.

---

## 3. First login and server hardening

```bash
ssh root@YOUR_SERVER_IP
```

```bash
# Updates + essentials
apt update && apt upgrade -y
apt install -y nginx certbot python3-certbot-nginx git ufw sqlite3

# Firewall: only SSH + web
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

# Swap (needed on 1–2 GB servers so the build doesn't run out of memory)
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab

# A normal user to run the app (don't run the site as root)
adduser --disabled-password --gecos "" rajat
usermod -aG sudo rajat
passwd rajat            # set a strong password for sudo
mkdir -p /home/rajat/.ssh && cp ~/.ssh/authorized_keys /home/rajat/.ssh/ 2>/dev/null; chown -R rajat:rajat /home/rajat/.ssh
```

Install Node.js 22 and PM2:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
npm i -g pm2
node -v   # should print v22.x
```

---

## 4. Install the app

```bash
mkdir -p /var/www/carsbyrajat && chown rajat:rajat /var/www/carsbyrajat
su - rajat
cd /var/www/carsbyrajat
git clone https://github.com/YOUR_USERNAME/carsbyrajat.git .
# (For a private repo, GitHub asks for a Personal Access Token as the password.)
npm ci
```

Create the secrets file:

```bash
cp .env.example .env
node -e "console.log('AUTH_SECRET=' + require('crypto').randomBytes(48).toString('hex'))"
nano .env
```

Fill in `.env` like this, pasting the `AUTH_SECRET` printed above:

```
DATABASE_URL="file:../storage/carsbyrajat.db"
AUTH_SECRET="<paste the long random value>"
NEXT_PUBLIC_SITE_URL="https://yourdomain.com"
NEXT_PUBLIC_GA_ID=""
UPLOAD_DIR="./storage/uploads"
SEED_ADMIN_EMAIL="your-email@example.com"
SEED_ADMIN_PASSWORD="<a strong password, 10+ chars, letters + numbers>"
```

Save with `Ctrl+O`, then `Enter`, then `Ctrl+X`. Then run:

```bash
chmod 600 .env
mkdir -p storage/uploads backups
npx prisma db push          # creates the database
npm run db:seed             # creates your admin login from SEED_ADMIN_*
npm run build               # takes 1–3 minutes
```

Start the app and make it survive reboots:

```bash
pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup                 # copy-paste the "sudo env PATH=..." line it prints, then run it
pm2 install pm2-logrotate   # keeps log files from filling the disk
curl -I http://127.0.0.1:3000   # should show HTTP/1.1 200
```

> The app listens only on `127.0.0.1:3000`, so it isn't reachable from the internet directly. Nginx sits in front of it.

---

## 5. Nginx and free HTTPS

```bash
exit                         # back to root
cp /var/www/carsbyrajat/deploy/nginx.conf /etc/nginx/sites-available/carsbyrajat
sed -i 's/yourdomain.com/YOURREALDOMAIN.com/g' /etc/nginx/sites-available/carsbyrajat
ln -s /etc/nginx/sites-available/carsbyrajat /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
```

Once DNS points to the server (check with `ping yourdomain.com`), run:

```bash
certbot --nginx -d yourdomain.com -d www.yourdomain.com --redirect -m your-email@example.com --agree-tos -n
```

Certbot installs the SSL certificate, redirects all `http://` traffic to `https://`, and renews the certificate automatically. Test the renewal with:

```bash
certbot renew --dry-run
```

Now open **https://yourdomain.com**. The site should load, and **https://yourdomain.com/admin** should show the login page.

> **Using Cloudflare?** Set SSL/TLS mode to **Full (strict)** and run certbot *before* turning the orange proxy cloud on.

---

## 6. Daily backups

```bash
su - rajat
crontab -e
```

Add this line to back up every night at 3 AM (the last 14 backups are kept on the server):

```
0 3 * * * cd /var/www/carsbyrajat && /usr/bin/npm run backup >> backups/backup.log 2>&1
```

**Keep a copy off the server too.** If the VPS dies, backups stored only on it are lost with it. The easiest option is Google Drive through rclone:

```bash
sudo apt install -y rclone
rclone config            # create a remote named "gdrive" (type: drive), follow the prompts
crontab -e               # add the line below
30 3 * * * rclone sync /var/www/carsbyrajat/backups gdrive:carsbyrajat-backups
```

Also turn on your VPS provider's weekly snapshot or backup option if it has one (Hostinger, DigitalOcean and Lightsail all do).

**To restore:**

```bash
pm2 stop carsbyrajat
cp backups/<date>/carsbyrajat.db storage/carsbyrajat.db
rm -rf storage/uploads && cp -r backups/<date>/uploads storage/uploads
pm2 start carsbyrajat
```

---

## 7. After launch (15 minutes)

1. Log in at `/admin`. Under **My account**, change the password.
2. Under **Site settings**, fill in email, full address, the Google Maps share link and working hours.
3. Under **Team & roles**, add staff as **Editors**.
4. Under **Cars → Add car**, add your real cars.
5. **Google Analytics:** create a GA4 property and copy the `G-XXXX` ID into `.env` as `NEXT_PUBLIC_GA_ID`. Then run `npm run build && pm2 reload carsbyrajat`.
6. **Google Search Console:** add the domain, then submit `https://yourdomain.com/sitemap.xml`.
7. **Google Business Profile:** add the website link there too. It drives a lot of local "used cars Nagpur" traffic.
8. **Uptime alert (free):** at uptimerobot.com, monitor `https://yourdomain.com` so you get an email or app alert if the site goes down.

---

## Updating the site later

On your PC, after making changes:

```bash
git add . && git commit -m "update" && git push
```

On the server:

```bash
su - rajat
cd /var/www/carsbyrajat && bash deploy/update.sh
```

The script backs up first, then pulls the code, installs, migrates, builds and restarts.

---

## Useful commands

| What | Command |
|---|---|
| Is the app running? | `pm2 status` |
| Live logs | `pm2 logs carsbyrajat` |
| Restart | `pm2 reload carsbyrajat` |
| Nginx errors | `sudo tail -50 /var/log/nginx/error.log` |
| Disk space | `df -h` |
| Count cars in DB | `sqlite3 storage/carsbyrajat.db "select count(*) from Car;"` |
| Reset a forgotten admin password | change `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` in `.env` to a **new** email → `npm run db:seed` → log in → disable the old account in Team & roles |

## Troubleshooting

- **`npm run build` gets "Killed":** the server ran out of RAM. Add swap (step 3), or upgrade to 2 GB.
- **502 Bad Gateway:** the app isn't running. Check `pm2 status` and `pm2 logs carsbyrajat`.
- **Photo upload fails on big photos:** check that `client_max_body_size 60M;` is in the Nginx config, then run `sudo systemctl reload nginx`.
- **Admin login keeps sending you back to the login page:** `AUTH_SECRET` is missing or was changed. Fix `.env`, then run `pm2 reload carsbyrajat --update-env`.
- **Site still shows old phone or address:** Settings changes apply instantly. If you edited `.env` instead, rebuild.
- **SSL error:** DNS wasn't pointing to the server when certbot ran. Fix DNS, then re-run the certbot command.
