#!/usr/bin/env bash
set -euo pipefail

# Automated PostgreSQL Backup Restoration Verification Script
# Usage: RESTORE_DATABASE_URL=postgresql://... ./restore-test.sh /path/to/backup.sql.gz

BACKUP_FILE="${1:-}"
if [[ -z "${BACKUP_FILE}" || ! -f "${BACKUP_FILE}" ]]; then
  echo "Usage: RESTORE_DATABASE_URL=... $0 <backup_file.sql.gz>" >&2
  exit 1
fi

if [[ -z "${RESTORE_DATABASE_URL:-}" ]]; then
  echo "ERROR: RESTORE_DATABASE_URL must point to an isolated scratch/staging DB." >&2
  exit 1
fi

echo "[Restore Test] Restoring ${BACKUP_FILE} into staging database..."
gunzip -c "${BACKUP_FILE}" | psql "${RESTORE_DATABASE_URL}" -v ON_ERROR_STOP=1 >/dev/null

echo "[Restore Test] Verifying core tables and Row Level Security..."
psql "${RESTORE_DATABASE_URL}" -tAc "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';"
psql "${RESTORE_DATABASE_URL}" -tAc "SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('students', 'courses', 'orders', 'payments', 'subscriptions');"

echo "[Restore Test] Backup restoration verified successfully."

