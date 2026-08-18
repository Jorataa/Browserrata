#!/usr/bin/env bash
set -euo pipefail

# ==========================================
# Browserrata Production Restore Script
# Safely verifies and restores data from a backup archive
# ==========================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
BACKUP_DIR="${ROOT_DIR}/backups"
DATA_DIR="${ROOT_DIR}/data"

echo "=========================================="
echo " Browserrata Data Restoration Tool"
echo "=========================================="

if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup-file.tar.gz> [--force]"
  echo ""
  echo "Available backups in ${BACKUP_DIR}:"
  ls -lh "${BACKUP_DIR}"/browserrata_backup_*.tar.gz 2>/dev/null || echo "  (No backups found)"
  exit 1
fi

BACKUP_FILE="$1"
FORCE="${2:-}"

if [ ! -f "${BACKUP_FILE}" ]; then
  # Check if path is relative to backup dir
  if [ -f "${BACKUP_DIR}/${BACKUP_FILE}" ]; then
    BACKUP_FILE="${BACKUP_DIR}/${BACKUP_FILE}"
  else
    echo "Error: Backup file '${BACKUP_FILE}' not found." >&2
    exit 1
  fi
fi

# 1. Verify Checksum if available
CHECKSUM_FILE="${BACKUP_FILE}.sha256"
if [ -f "${CHECKSUM_FILE}" ]; then
  echo "Verifying SHA-256 checksum..."
  (cd "$(dirname "${BACKUP_FILE}")" && sha256sum -c "$(basename "${CHECKSUM_FILE}")")
  echo "✓ Checksum verification passed."
else
  echo "Warning: No checksum file found. Skipping checksum verification."
fi

# 2. Confirmation prompt unless --force is provided
if [ "${FORCE}" != "--force" ]; then
  echo ""
  echo "WARNING: Restoring will replace the current data directory '${DATA_DIR}'."
  echo "A safety backup of the current state will be created first."
  read -r -p "Are you sure you want to proceed with restore? (yes/no): " CONFIRM
  if [ "${CONFIRM}" != "yes" ]; then
    echo "Restoration aborted."
    exit 0
  fi
fi

# 3. Create Safety Pre-Restore Backup
if [ -d "${DATA_DIR}" ]; then
  PRE_RESTORE_BACKUP="${BACKUP_DIR}/pre_restore_backup_$(date +%Y%m%d_%H%M%S).tar.gz"
  echo "Creating pre-restore safety snapshot: ${PRE_RESTORE_BACKUP}..."
  tar -czf "${PRE_RESTORE_BACKUP}" -C "${ROOT_DIR}" data
fi

# 4. Extract Archive
echo "Restoring data from ${BACKUP_FILE}..."
tar -xzf "${BACKUP_FILE}" -C "${ROOT_DIR}"

# 5. Verify Structure
if [ -d "${DATA_DIR}/profiles" ]; then
  RESTORED_COUNT=$(find "${DATA_DIR}/profiles" -mindepth 1 -maxdepth 1 -type d 2>/dev/null | wc -l || echo 0)
  echo "✓ Restoration completed successfully!"
  echo "  Profiles restored: ${RESTORED_COUNT}"
else
  echo "Warning: Restored data directory did not contain profiles folder."
fi
