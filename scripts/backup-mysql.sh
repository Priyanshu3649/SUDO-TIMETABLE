#!/usr/bin/env bash
#
# backup-mysql.sh - Automated daily MySQL 8 logical backup.
#
# Creates a timestamped, gzip-compressed mysqldump of the configured database,
# verifies the archive integrity (non-empty + `gzip -t`), and prunes backups
# older than RETENTION_DAYS. Never embeds credentials: connection details are
# read from DATABASE_URL or the discrete DB_* variables and are passed to the
# client via a temporary --defaults-extra-file (never on the process argv).
#
# Configuration (all optional unless noted):
#   DATABASE_URL     mysql://user:pass@host:port/dbname   (preferred; parsed)
#   DB_HOST          default 127.0.0.1
#   DB_PORT          default 3306
#   DB_USER          default root
#   DB_PASSWORD      default (empty)
#   DB_NAME          required when DATABASE_URL is not set
#   BACKUP_DIR       default <repo-root>/backups
#   RETENTION_DAYS   default 14
#
# Exit codes: 0 = success, 1 = failure.

set -euo pipefail

# --- logging helpers -------------------------------------------------------
log()  { printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S%z')" "$*"; }
fail() { log "ERROR: $*" >&2; exit 1; }

# --- dependency check ------------------------------------------------------
for bin in mysqldump gzip find; do
  command -v "$bin" >/dev/null 2>&1 || fail "required command not found: $bin"
done

# --- configuration ---------------------------------------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_BACKUP_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)/backups"

BACKUP_DIR="${BACKUP_DIR:-$DEFAULT_BACKUP_DIR}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-root}"
DB_PASSWORD="${DB_PASSWORD:-}"
DB_NAME="${DB_NAME:-}"

# Percent-decode a URL component (e.g. %40 -> @, %20/+ -> space).
urldecode() {
  local s="${1//+/ }"
  printf '%b' "${s//%/\\x}"
}

# Parse mysql://user:pass@host:port/dbname into the DB_* variables above.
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
  dbpart="${dbpart%%\?*}"   # drop any query string

  DB_HOST="${hostpart%%:*}"
  if [[ "$hostpart" == *:* ]]; then
    DB_PORT="${hostpart#*:}"
  fi

  [[ -n "$dbpart" ]] && DB_NAME="$dbpart"
  return 0
}

if [[ -n "${DATABASE_URL:-}" ]]; then
  parse_database_url "$DATABASE_URL"
  log "Parsed connection settings from DATABASE_URL."
fi

[[ -n "$DB_NAME" ]] || fail "no database name: set DATABASE_URL or DB_NAME."
[[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]] || fail "RETENTION_DAYS must be a non-negative integer."

# --- prepare secure client config -----------------------------------------
mkdir -p "$BACKUP_DIR"
[[ -w "$BACKUP_DIR" ]] || fail "backup directory not writable: $BACKUP_DIR"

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

# --- run the dump ----------------------------------------------------------
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
FINAL_PATH="${BACKUP_DIR}/${DB_NAME}-${TIMESTAMP}.sql.gz"
TMP_PATH="${FINAL_PATH}.tmp"

log "Starting backup of '${DB_NAME}' on ${DB_HOST}:${DB_PORT} -> ${FINAL_PATH}"

if ! mysqldump --defaults-extra-file="$MYSQL_CNF" \
      --single-transaction --routines --triggers --events \
      --no-tablespaces \
      "$DB_NAME" | gzip -c > "$TMP_PATH"; then
  rm -f "$TMP_PATH"
  fail "mysqldump failed; incomplete backup removed."
fi

# --- verify ---------------------------------------------------------------
if [[ ! -s "$TMP_PATH" ]]; then
  rm -f "$TMP_PATH"
  fail "backup file is empty."
fi
if ! gzip -t "$TMP_PATH"; then
  rm -f "$TMP_PATH"
  fail "backup archive failed the gzip integrity check."
fi

mv "$TMP_PATH" "$FINAL_PATH"
SIZE="$(du -h "$FINAL_PATH" | cut -f1)"
log "Backup OK: ${FINAL_PATH} (${SIZE})"

# --- prune ----------------------------------------------------------------
log "Pruning backups older than ${RETENTION_DAYS} day(s) in ${BACKUP_DIR} ..."
PRUNED="$(find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.sql.gz' \
  -mtime +"$RETENTION_DAYS" -print -delete | wc -l | tr -d ' ')"
log "Pruned ${PRUNED} old backup file(s)."

log "Done."
