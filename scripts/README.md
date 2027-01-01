# Database Backup & Restore Scripts

Automated daily MySQL 8 backups and a tested restore procedure for the
Timtable Studio backend. These scripts implement **GAP-013**.

| Script | Purpose |
|---|---|
| [`backup-mysql.sh`](./backup-mysql.sh) | Timestamped `mysqldump` + gzip, integrity check, retention pruning. |
| [`restore-mysql.sh`](./restore-mysql.sh) | Restore a `.sql.gz` dump into a target database (requires `--yes`). |

Both scripts are POSIX-ish bash, idempotent, and read credentials only from
environment variables — **no secrets are ever hardcoded or written to the
repository**. Credentials are handed to the MySQL client through a temporary
`--defaults-extra-file` (mode `600`, deleted on exit) so they never appear on
the process command line.

## Requirements

- `mysqldump` and `mysql` clients matching the server version (MySQL 8).
- `gzip` and `find` (standard on Linux/macOS).

## Environment Variables

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | _(unset)_ | Preferred. `mysql://user:pass@host:port/dbname`. Percent-encoded passwords are decoded automatically. When set, it overrides the discrete `DB_*` variables below. |
| `DB_HOST` | `127.0.0.1` | Used when `DATABASE_URL` is unset. |
| `DB_PORT` | `3306` | Used when `DATABASE_URL` is unset. |
| `DB_USER` | `root` | Used when `DATABASE_URL` is unset. |
| `DB_PASSWORD` | _(empty)_ | Used when `DATABASE_URL` is unset. |
| `DB_NAME` | _(required)_ | Target database name. Required if `DATABASE_URL` is not set. |
| `BACKUP_DIR` | `<repo-root>/backups` | Directory where `.sql.gz` dumps are written. Created if missing. |
| `RETENTION_DAYS` | `14` | Backups older than this many days are pruned after a successful backup. |

`DATABASE_URL` is the same variable the backend reads from `server/.env`, so a
typical invocation reuses it directly.

## Usage

### Back up

```bash
# Use DATABASE_URL from the environment:
export DATABASE_URL="$(grep -E '^DATABASE_URL=' server/.env | cut -d= -f2- | tr -d '"')"
scripts/backup-mysql.sh

# Or use discrete variables:
DB_HOST=127.0.0.1 DB_USER=root DB_PASSWORD='secret' DB_NAME=school_scheduler \
  scripts/backup-mysql.sh

# Custom location and retention:
BACKUP_DIR=/var/backups/school_scheduler RETENTION_DAYS=30 scripts/backup-mysql.sh
```

The script logs each step to stdout, writes
`<BACKUP_DIR>/<db>-YYYYmmdd-HHMMSS.sql.gz`, verifies the archive with
`gzip -t`, and exits non-zero on any failure.

### Restore

```bash
# Dry run (prints the plan, changes nothing):
scripts/restore-mysql.sh backups/school_scheduler-20261229-020000.sql.gz

# Perform the restore (destructive):
scripts/restore-mysql.sh --yes backups/school_scheduler-20261229-020000.sql.gz
```

Restore prints next steps (Prisma `migrate status`, PM2 restart, smoke test)
when it finishes.

## Scheduling Daily Backups

### Option A — cron

Run at 02:00 every day. Use an absolute path and a fixed environment:

```cron
# /etc/cron.d/school-scheduler-backup  (or in `crontab -e`)
0 2 * * * root cd /var/www/school-scheduler && /usr/bin/env bash -lc 'set -a; . ./server/.env; set +a; scripts/backup-mysql.sh >> /var/log/school-scheduler-backup.log 2>&1'
```

The `0 2 * * *` schedule runs the backup daily at 02:00 server time. Ensure
`/var/log/school-scheduler-backup.log` is writable by the cron user.

### Option B — systemd timer

`/etc/systemd/system/school-scheduler-backup.service`:

```ini
[Unit]
Description=MySQL backup for school-scheduler
After=network-online.target

[Service]
Type=oneshot
WorkingDirectory=/var/www/school-scheduler
# Load DATABASE_URL / DB_* from the app environment file:
EnvironmentFile=/var/www/school-scheduler/server/.env
ExecStart=/var/www/school-scheduler/scripts/backup-mysql.sh
```

`/etc/systemd/system/school-scheduler-backup.timer`:

```ini
[Unit]
Description=Run the school-scheduler MySQL backup daily

[Timer]
OnCalendar=*-*-* 02:00:00
Persistent=true

[Install]
WantedBy=timers.target
```

Enable it:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now school-scheduler-backup.timer
systemctl list-timers school-scheduler-backup.timer
```

## Retention

Backups older than `RETENTION_DAYS` (default **14**) are deleted by the backup
script after each successful run. Pruning only ever removes `*.sql.gz` files
directly inside `BACKUP_DIR`. Override per run with `RETENTION_DAYS=30` or by
setting it in the service/cron environment.

## Testing a Restore (Acceptance Criterion)

The "tested restore" requirement is met by restoring the newest backup into a
throwaway scratch database — never the production database:

```bash
# 1. Create a scratch database:
mysql -h 127.0.0.1 -u root -p -e "CREATE DATABASE IF NOT EXISTS school_scheduler_restore_test;"

# 2. Restore the latest dump into the scratch DB (note DB_NAME override):
LATEST="$(ls -t backups/*.sql.gz | head -n1)"
DATABASE_URL= DB_NAME=school_scheduler_restore_test \
  DB_USER=root DB_PASSWORD='secret' DB_HOST=127.0.0.1 \
  scripts/restore-mysql.sh --yes "$LATEST"

# 3. Verify a few tables exist and have rows:
mysql -h 127.0.0.1 -u root -p school_scheduler_restore_test \
  -e "SHOW TABLES; SELECT COUNT(*) FROM School;"

# 4. Drop the scratch database:
mysql -h 127.0.0.1 -u root -p -e "DROP DATABASE school_scheduler_restore_test;"
```

If the restore completes and the tables/rows look correct, the backup is
verified restorable. Run this drill at least monthly and after any schema
migration.
