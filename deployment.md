# Deployment — SUDO TIMETABLE

This project is designed for an Ubuntu 22.04+ EC2 / VPS server using **PM2**, **Nginx**, **MySQL 8**, **Python (OR-Tools CP-SAT)**, and optional **Ollama** / **Cloudflare**.

---

## 1. Server Requirements

- Ubuntu 22.04 or newer
- Node.js 20 LTS or newer
- pnpm 9+ (via Corepack)
- MySQL 8.0 or newer
- Python 3.11+ & `python3-venv` (for the OR-Tools CP-SAT optimization service)
- Nginx
- PM2

---

## 2. Initial Server Setup

```bash
sudo apt update
sudo apt install -y nginx mysql-server python3 python3-venv python3-pip git

curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

corepack enable
corepack prepare pnpm@9.15.4 --activate
sudo npm install -g pm2
```

Create the MySQL 8 database and application user:

```bash
sudo mysql
```

```sql
CREATE DATABASE school_scheduler CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'sudo_timetable_user'@'localhost' IDENTIFIED BY 'replace-with-strong-password';
GRANT ALL PRIVILEGES ON school_scheduler.* TO 'sudo_timetable_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

---

## 3. Application Setup

```bash
sudo mkdir -p /var/www/sudo-timetable
sudo chown -R $USER:$USER /var/www/sudo-timetable
git clone https://github.com/Priyanshu3649/SUDO-TIMETABLE.git /var/www/sudo-timetable
cd /var/www/sudo-timetable

pnpm install
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env` with production values (never commit `.env` files):

- `DATABASE_URL="mysql://sudo_timetable_user:replace-with-strong-password@127.0.0.1:3306/school_scheduler"`
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (strong random 64+ char strings)
- `CLIENT_ORIGINS=https://your-domain.com,http://3.110.56.128`
- `SOLVER_SERVICE_URL=http://127.0.0.1:8001`
- Optional: `OLLAMA_BASE_URL=http://127.0.0.1:11434`, `SMTP_*`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`

Push the Prisma schema to MySQL and build all workspaces:

```bash
cd /var/www/sudo-timetable/server
npx prisma db push
npx prisma generate
cd /var/www/sudo-timetable

pnpm build
```

---

## 4. Python OR-Tools Solver Service (Recommended)

```bash
cd /var/www/sudo-timetable/solver
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
deactivate
```

Start the solver with PM2:

```bash
pm2 start /var/www/sudo-timetable/solver/.venv/bin/uvicorn \
  --name sudo-timetable-solver \
  --cwd /var/www/sudo-timetable/solver \
  -- main:app --host 127.0.0.1 --port 8001
```

---

## 5. Start API Server with PM2

`ecosystem.config.js` starts `school-scheduler-api` on port `4000` (matching `nginx.conf` upstream `127.0.0.1:4000`).  
If you change `PORT` in `ecosystem.config.js` (e.g., to `5004`), update the `proxy_pass` port in `nginx.conf` to match.

```bash
cd /var/www/sudo-timetable
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

---

## 6. Nginx Configuration

Copy `nginx.conf`, update `server_name` and `root /var/www/sudo-timetable/client/dist;`, then test and reload Nginx:

```bash
sudo cp /var/www/sudo-timetable/nginx.conf /etc/nginx/sites-available/sudo-timetable
sudo ln -sf /etc/nginx/sites-available/sudo-timetable /etc/nginx/sites-enabled/sudo-timetable
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

Nginx serves the React SPA from `client/dist` and proxies `/api/`, `/socket.io/`, and `/health` to the Node.js API.

---

## 7. Cloudflare / HTTPS (Optional)

- Point your domain DNS `A` record to the EC2 public IP (`3.110.56.128`).
- Enable SSL/TLS `Full (strict)` with an origin certificate or Certbot (`sudo apt install -y certbot python3-certbot-nginx`).
- Keep WebSockets enabled for Socket.IO real-time updates.

---

## 8. Updating the Deployment

```bash
cd /var/www/sudo-timetable
git pull origin main
pnpm install
cd server && npx prisma db push && npx prisma generate && cd ..
pnpm build
pm2 reload ecosystem.config.js
pm2 restart sudo-timetable-solver
sudo systemctl reload nginx
```

---

## 9. Useful Operations Commands

```bash
pm2 status
pm2 logs school-scheduler-api
pm2 logs sudo-timetable-solver
pm2 restart school-scheduler-api
sudo nginx -t && sudo systemctl reload nginx
```

---

## 10. MySQL 8 Backups & Restore

Daily MySQL 8 backups are handled by `scripts/backup-mysql.sh`, which writes timestamped gzip dumps into `BACKUP_DIR` (default `./backups`), verifies each archive, and prunes dumps older than `RETENTION_DAYS` (default `14` days).

Schedule daily backups via cron:

```cron
# /etc/cron.d/sudo-timetable-backup
0 2 * * * root cd /var/www/sudo-timetable && /usr/bin/env bash -lc 'set -a; . ./server/.env; set +a; scripts/backup-mysql.sh >> /var/log/sudo-timetable-backup.log 2>&1'
```

Restore from a backup (destructive — requires `--yes`):

```bash
scripts/restore-mysql.sh --yes backups/school_scheduler-YYYYmmdd-HHMMSS.sql.gz
```
