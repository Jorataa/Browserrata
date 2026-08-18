#!/usr/bin/env bash
set -euo pipefail

# ==========================================
# Browserrata Production Backup Script
# Creates a compressed, checksummed snapshot of all browser profiles & data
# ==========================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
DATA_DIR="${ROOT_DIR}/data"
BACKUP_DIR="${ROOT_DIR}/backups"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
ARCHIVE_NAME="browserrata_backup_${TIMESTAMP}.tar.gz"
ARCHIVE_PATH="${BACKUP_DIR}/${ARCHIVE_NAME}"
CHECKSUM_PATH="${ARCHIVE_PATH}.sha256"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

mkdir -p "${BACKUP_DIR}"

echo "=========================================="
echo " Browserrata Data Backup: ${TIMESTAMP}"
echo "=========================================="

if [ ! -d "${DATA_DIR}" ]; then
  echo "Error: Data directory '${DATA_DIR}' does not exist." >&2
  exit 1
fi

PROFILE_COUNT=$(find "${DATA_DIR}/profiles" -mindepth 1 -maxdepth 1 -type d 2>/dev/null | wc -l || echo 0)
echo "Found ${PROFILE_COUNT} persistent browser profile(s) to back up."

echo "Creating compressed archive: ${ARCHIVE_NAME}..."
tar -czf "${ARCHIVE_PATH}" -C "${ROOT_DIR}" data

echo "Generating SHA-256 checksum..."
sha256sum "${ARCHIVE_PATH}" > "${CHECKSUM_PATH}"

ARCHIVE_SIZE=$(du -h "${ARCHIVE_PATH}" | cut -f1)
echo "✓ Backup created successfully!"
echo "  Archive:  ${ARCHIVE_PATH} (${ARCHIVE_SIZE})"
echo "  Checksum: $(cat "${CHECKSUM_PATH}")"

# Prune old backups based on retention policy
echo "Enforcing retention policy (${RETENTION_DAYS} days)..."
find "${BACKUP_DIR}" -name "browserrata_backup_*.tar.gz*" -type f -mtime +"${RETENTION_DAYS}" -exec rm -f {} + 2>/dev/null || true

echo "✓ Backup procedure complete."
