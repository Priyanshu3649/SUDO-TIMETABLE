# PM2 & CI Auto-Rollback Runbook

## 1. Pre-Deployment Verification

- Every push to `main` runs `.github/workflows/ci.yml`: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.
- Production deploy only pulls after `main` is green.

## 2. Fast Rollback on AWS EC2 (`3.110.56.128`)

If a release fails `/health/ready` or causes elevated 5xx errors:

```bash
ssh -i ~/Downloads/timetable-production-key.pem ubuntu@3.110.56.128
cd /home/ubuntu/SUDO-TIMETABLE
git log --oneline -n 5
git checkout <previous-known-good-commit>
pnpm install --frozen-lockfile && pnpm build
pm2 restart school-scheduler-api
sudo rm -rf /var/www/school-scheduler/client/dist
sudo cp -r /home/ubuntu/SUDO-TIMETABLE/client/dist /var/www/school-scheduler/client/dist
sudo systemctl reload nginx
curl -fsS http://127.0.0.1:5004/health/ready
```

## 3. Database Backup & Restore

- Automated backup: `scripts/backup-mysql.sh`
- Restore procedure: `scripts/restore-mysql.sh`
