# Scalability & Infrastructure Blueprint (Reference)

> Reference architecture notes for scaling SUDO TIMETABLE beyond a single EC2 node. These files document production infrastructure targets without faking live cloud provisioning.

## 1. Horizontal Scaling & Stateless API

- Run multiple Node API instances behind [nginx-load-balancer.conf](./nginx-load-balancer.conf) (`least_conn`).
- Attach `REDIS_URL` so [redis.ts](../server/src/config/redis.ts), `idempotencyMiddleware`, and Socket.IO Redis adapter share state across instances.

## 2. Prisma Read-Replica Routing

- For heavy read endpoints (`/api/analytics/*`, `/api/reports/*`), attach `@prisma/extension-read-replicas` in `server/src/config/prisma.ts` pointing `DATABASE_READ_REPLICA_URL` to a MySQL read replica while keeping mutations on the primary `DATABASE_URL`.

## 3. MySQL Table Partitioning Plan

- **`audit_logs` (`timestamp`)**: `PARTITION BY RANGE (YEAR(timestamp) * 100 + MONTH(timestamp))` monthly partitions; drop/archive partitions older than 12 months.
- **`notification_delivery_logs` (`created_at`)**: Monthly `RANGE` partitions for fast retention cleanup.
- **`schedules` (`school_id`)**: `PARTITION BY HASH(CRC32(school_id)) PARTITIONS 16` for multi-tenant isolation at scale.

## 4. Auto-Scaling Thresholds & Alerting

- **EC2 / Container Auto-Scaling**: Scale out when average CPU > `65%` for 3 minutes OR P95 latency on `/health` > `500ms`. Scale in when CPU < `25%` for 10 minutes.
- **Uptime & Error Phone Alerts**:
  - Point external uptime monitor (AWS CloudWatch / UptimeRobot / BetterStack) at `GET /health/ready` every `60s`.
  - Set `ERROR_ALERT_WEBHOOK_URL` in `server/.env` to forward 5xx spikes to Slack/PagerDuty/SMS.
