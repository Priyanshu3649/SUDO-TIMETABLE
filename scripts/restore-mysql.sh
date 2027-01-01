#!/usr/bin/env bash
#
# restore-mysql.sh - Restore a gzip-compressed mysqldump into MySQL 8.
#
# Usage:
#   scripts/restore-mysql.sh [--yes] <dump.sql.gz>
#
# Without --yes the script prints the plan and exits (dry run), so a
# destructive restore never runs by accident. Credentials are read from
# DATABASE_URL or the discrete DB_* variables and passed to the client via a
# temporary --defaults-extra-file (never on the process argv).
#
# Configuration mirrors backup-mysql.sh:
#   DATABASE_URL     mysql://user:pass@host:port/dbname   (preferred; parsed)
#   DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME
#
# Exit codes: 0 = success, 1 = failure.

set -euo pipefail

# --- logging helpers -------------------------------------------------------
log()  { printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S%z')" "$*"; }
fail() { log "ERROR: $*" >&2; exit 1; }

usage() {
  cat <<'USAGE'
Usage: restore-mysql.sh [--yes] <dump.sql.gz>

Restores a gzip-compressed mysqldump (produced by backup-mysql.sh) into the
database configured via DATABASE_URL or the DB_* environment variables.

Options:
  --yes, -y     Actually perform the restore (without it, dry run only).
  -h, --help    Show this help and exit.
USAGE
}

# --- dependency check ------------------------------------------------------
for bin in mysql gzip; do
  command -v "$bin" >/dev/null 2>&1 || fail "required command not found: $bin"
done

# --- argument parsing ------------------------------------------------------
CONFIRMED=0
DUMP_FILE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --yes|-y)   CONFIRMED=1 ;;
    -h|--help)  usage; exit 0 ;;
    -*)         fail "unknown option: $1" ;;
    *)
      [[ -z "$DUMP_FILE" ]] || fail "unexpected extra argument: $1"
      DUMP_FILE="$1"
      ;;
  esac
  shift
done

[[ -n "$DUMP_FILE" ]] || { usage; fail "missing dump file argument."; }
[[ -f "$DUMP_FILE" ]] || fail "dump file not found: $DUMP_FILE"
gzip -t "$DUMP_FILE" 2>/dev/null || fail "dump file is not a valid gzip archive: $DUMP_FILE"

# --- configuration ---------------------------------------------------------
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-root}"
DB_PASSWORD="${DB_PASSWORD:-}"
DB_NAME="${DB_NAME:-}"

urldecode() {
  local s="${1//+/ }"
  printf '%b' "${s//%/\\x}"
}

parse_database_url() {
  local url="$1" userinfo rest hostpart dbpart
  url="${url#mysql://}"
  url="${url#mariadb://}"

  userinfo="${url%%@*}"
  rest="${url#*@}"

  DB_USER="${userinfo%%:*}"
  if [[ "$userinfo" == *:* ]]; then
    DB_PASSWORD="$(urldecode "${userinfo#*:}")"
  fi

  hostpart="${rest%%/*}"
  dbpart="${rest#*/}"
  dbpart="${dbpart%%\?*}"

  DB_HOST="${hostpart%%:*}"
  if [[ "$hostpart" == *:* ]]; then
    DB_PORT="${hostpart#*:}"
  fi

  [[ -n "$dbpart" ]] && DB_NAME="$dbpart"
  return 0
}

if [[ -n "${DATABASE_URL:-}" ]]; then
  parse_database_url "$DATABASE_URL"
fi

[[ -n "$DB_NAME" ]] || fail "no target database: set DATABASE_URL or DB_NAME."

# --- print plan ------------------------------------------------------------
log "Restore source  : ${DUMP_FILE}"
log "Target database : ${DB_NAME} @ ${DB_HOST}:${DB_PORT} (user ${DB_USER})"
log "WARNING: this OVERWRITES objects that already exist in the target database."

if [[ "$CONFIRMED" -ne 1 ]]; then
  log "Dry run only. Re-run with --yes to perform the restore."
  exit 0
fi

# --- prepare secure client config -----------------------------------------
MYSQL_CNF="$(mktemp)"
chmod 600 "$MYSQL_CNF"
trap 'rm -f "$MYSQL_CNF"' EXIT
{
  printf '[client]\n'
  printf 'host=%s\n'     "$DB_HOST"
  printf 'port=%s\n'     "$DB_PORT"
  printf 'user=%s\n'     "$DB_USER"
  printf 'password=%s\n' "$DB_PASSWORD"
} > "$MYSQL_CNF"

# --- restore ---------------------------------------------------------------
log "Restoring into '${DB_NAME}' ..."
if ! gzip -dc "$DUMP_FILE" \
      | mysql --defaults-extra-file="$MYSQL_CNF" "$DB_NAME"; then
  fail "restore failed."
fi

log "Restore completed successfully."
log "Next steps:"
cat <<'NEXT'
  1. Confirm schema is up to date:
       pnpm --filter server exec prisma migrate status
  2. Restart the API process:
       pm2 restart school-scheduler-api
  3. Smoke-test: check key tables / endpoints and application logs.
NEXT
