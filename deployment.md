# Deployment

This project is designed for a small Ubuntu VPS using PM2, Nginx, Cloudflare, and PostgreSQL. It does not use Docker.

## Server Requirements

- Ubuntu 22.04 or newer
- Node.js 20 LTS or newer
- pnpm through Corepack
- PostgreSQL 15 or newer
- Nginx
- PM2

## Initial Setup

```bash
sudo apt update
sudo apt install -y nginx postgresql postgresql-contrib

curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

corepack enable
corepack prepare pnpm@9.15.4 --activate
sudo npm install -g pm2
```

Create the database and user:

```bash
sudo -u postgres psql
CREATE DATABASE school_scheduler;
CREATE USER school_scheduler_user WITH ENCRYPTED PASSWORD 'replace-this-password';
GRANT ALL PRIVILEGES ON DATABASE school_scheduler TO school_scheduler_user;
\q
```

## Application Setup

```bash
git clone <your-repository-url> /var/www/school-scheduler
cd /var/www/school-scheduler
pnpm install
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Update `server/.env` with production secrets, the PostgreSQL connection string, and
the allowed browser origins:

```bash
CLIENT_ORIGINS=http://localhost:5173,http://192.168.29.56:5173,https://schedule.rikon-karmakar.quest
```

Each value must be a full `http` or `https` origin. Credentialed API requests and
Socket.IO connections are rejected when the browser origin is not in this list.

```bash
pnpm build
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

## Nginx

Copy the provided config and update `server_name`:

```bash
sudo cp nginx.conf /etc/nginx/sites-available/school-scheduler
sudo ln -s /etc/nginx/sites-available/school-scheduler /etc/nginx/sites-enabled/school-scheduler
sudo nginx -t
sudo systemctl reload nginx
```

The frontend is served from `client/dist`. API traffic is proxied to `127.0.0.1:4000`.

## Cloudflare

- Point the domain DNS record to the VPS public IP.
- Enable proxying for the DNS record.
- Use SSL/TLS mode `Full (strict)` when an origin certificate is installed.
- Keep WebSockets enabled for Socket.IO.
- Add a firewall rule or rate limiting for `/api/auth/*` once authentication is implemented.

## Updating

```bash
cd /var/www/school-scheduler
git pull
pnpm install
pnpm build
pm2 reload ecosystem.config.js
```

## Useful Commands

```bash
pm2 status
pm2 logs school-scheduler-api
pm2 restart school-scheduler-api
sudo nginx -t
sudo systemctl reload nginx
```

## Database Backups

Daily MySQL 8 backups are handled by `scripts/backup-mysql.sh`, which produces
timestamped gzip dumps in `BACKUP_DIR` (default `./backups`), verifies each
archive, and prunes files older than `RETENTION_DAYS` (default 14 days).
Connection details are read from `DATABASE_URL` (or `DB_HOST`/`DB_PORT`/
`DB_USER`/`DB_PASSWORD`/`DB_NAME`) — no secrets are stored in the scripts.

Schedule the daily run with cron:

```cron
# /etc/cron.d/school-scheduler-backup
0 2 * * * root cd /var/www/school-scheduler && /usr/bin/env bash -lc 'set -a; . ./server/.env; set +a; scripts/backup-mysql.sh >> /var/log/school-scheduler-backup.log 2>&1'
```

Or with a systemd timer (`school-scheduler-backup.timer`, `OnCalendar=*-*-* 02:00:00`).
Both variants, and the full restore drill, are documented in
`scripts/README.md`.

Restore a dump (destructive — requires `--yes`):

```bash
scripts/restore-mysql.sh --yes backups/school_scheduler-YYYYmmdd-HHMMSS.sql.gz
```

Periodically verify backups by restoring the newest dump into a scratch
database (see `scripts/README.md`, "Testing a Restore").
