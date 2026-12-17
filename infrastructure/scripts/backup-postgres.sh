#!/usr/bin/env bash
set -euo pipefail

# Automated PostgreSQL Backup Script
# Requires DATABASE_URL and optional BACKUP_S3_URI (e.g., s3://lms-backups/postgres)

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_DIR="${BACKUP_DIR:-/tmp/lms-backups}"
BACKUP_FILE="${BACKUP_DIR}/lms_platform_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL is not set." >&2
  exit 1
fi

echo "[Backup] Creating compressed PostgreSQL dump at ${BACKUP_FILE}..."
pg_dump "${DATABASE_URL}" --no-owner --no-acl | gzip > "${BACKUP_FILE}"

if [[ -n "${BACKUP_S3_URI:-}" ]]; then
  echo "[Backup] Uploading to ${BACKUP_S3_URI}..."
  aws s3 cp "${BACKUP_FILE}" "${BACKUP_S3_URI}/lms_platform_${TIMESTAMP}.sql.gz" --sse aws:kms
fi

echo "[Backup] Completed successfully: ${BACKUP_FILE}"

