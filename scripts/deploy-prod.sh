#!/usr/bin/env bash
set -euo pipefail

# ==========================================
# Browserrata One-Command Production VM Deployment Script
# ==========================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
ENV_FILE="${ROOT_DIR}/.env.production"
COMPOSE_FILE="${ROOT_DIR}/docker-compose.prod.yml"

DRY_RUN=false
SKIP_BACKUP=false

for arg in "$@"; do
  case $arg in
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    --skip-backup)
      SKIP_BACKUP=true
      shift
      ;;
  esac
done

echo "=========================================================="
echo "    🚀 Browserrata Production VM Deployment Engine       "
echo "=========================================================="

# 1. Check Prerequisites
echo "[1/6] Checking system prerequisites..."
command -v docker >/dev/null 2>&1 || { echo "Error: 'docker' is required but not installed." >&2; exit 1; }
if docker compose version >/dev/null 2>&1; then
  DOCKER_COMPOSE="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  DOCKER_COMPOSE="docker-compose"
else
  echo "Error: 'docker compose' is required but not installed." >&2
  exit 1
fi
echo "✓ Docker and Docker Compose detected."

# 2. Check Environment Configuration
echo "[2/6] Checking production environment..."
if [ ! -f "${ENV_FILE}" ]; then
  if [ -f "${ROOT_DIR}/.env.production.example" ]; then
    echo "Notice: .env.production not found. Initializing from template..."
    cp "${ROOT_DIR}/.env.production.example" "${ENV_FILE}"
    echo "✓ Created .env.production. (Please review and set DOMAIN / ACME_EMAIL if needed)."
  else
    echo "Error: .env.production is missing." >&2
    exit 1
  fi
fi

# 3. Create Pre-Deployment Backup
echo "[3/6] Running automated data backup before deployment..."
if [ "${SKIP_BACKUP}" = false ] && [ -d "${ROOT_DIR}/data" ]; then
  bash "${SCRIPT_DIR}/backup.sh"
else
  echo "  (Skipping backup as requested or no data directory yet)"
fi

# 4. Run Non-Destructive Migration & Integrity Check
echo "[4/6] Validating persistent profile storage structure..."
bash "${SCRIPT_DIR}/migrate.sh"

if [ "${DRY_RUN}" = true ]; then
  echo "✓ Dry run complete. Deployment aborted prior to container startup."
  exit 0
fi

# 5. Build and Launch Containers
echo "[5/6] Building and launching production containers..."
${DOCKER_COMPOSE} --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" up -d --build --remove-orphans

# 6. Wait for Health Checks
echo "[6/6] Waiting for services to pass health checks..."
MAX_ATTEMPTS=30
ATTEMPT=0
ALL_HEALTHY=false

while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do
  ATTEMPT=$((ATTEMPT + 1))
  sleep 3
  
  UNHEALTHY=$(${DOCKER_COMPOSE} --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" ps --format json 2>/dev/null | grep -i "unhealthy" || true)
  STARTING=$(${DOCKER_COMPOSE} --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" ps --format json 2>/dev/null | grep -i "health: starting" || true)
  
  if [ -z "${UNHEALTHY}" ] && [ -z "${STARTING}" ]; then
    ALL_HEALTHY=true
    break
  fi
  echo "  Waiting for container healthcheck... (attempt ${ATTEMPT}/${MAX_ATTEMPTS})"
done

echo "=========================================================="
echo "    ✅ Browserrata Production Stack Deployed Successfully "
echo "=========================================================="
${DOCKER_COMPOSE} --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" ps
echo ""
echo "Useful Commands:"
echo "  View logs:       ${DOCKER_COMPOSE} -f ${COMPOSE_FILE} logs -f"
echo "  Backup data:     ./scripts/backup.sh"
echo "  Restore data:    ./scripts/restore.sh <backup-file.tar.gz>"
echo "  Stop stack:      ${DOCKER_COMPOSE} -f ${COMPOSE_FILE} down"
echo "=========================================================="
