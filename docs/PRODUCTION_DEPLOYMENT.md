# Production VM Deployment Guide

This guide describes how to deploy **Browserrata** as a high-availability, persistent cloud browser stack on a Linux Virtual Machine (AWS EC2, Google Compute Engine, Hetzner, DigitalOcean, Linode, or bare-metal).

---

## 1. System Requirements

* **OS**: Ubuntu 22.04 LTS / 24.04 LTS or Debian 12
* **CPU**: 2 vCPUs minimum (4+ vCPUs recommended for concurrent sessions)
* **RAM**: 4 GB minimum (8+ GB recommended for 5-10 concurrent browser sessions)
* **Disk**: 20+ GB SSD (for Chromium user data, cache, and profiles)
* **Network**: Inbound ports `80` (HTTP) and `443` (HTTPS) open on public firewall/security group

---

## 2. Production Stack Architecture

```text
                                  INTERNET
                                     │
                             (Ports 80 & 443)
                                     ▼
                    ┌─────────────────────────────────┐
                    │     Caddy HTTPS Reverse Proxy   │
                    │   (Auto Let's Encrypt TLS/WSS)  │
                    └───────────────┬─────────────────┘
                                    │
                  ┌─────────────────┴─────────────────┐
                  │                                   │
                  ▼                                   ▼
        ┌───────────────────┐               ┌───────────────────┐
        │  Next.js Frontend │               │   Browser Worker  │
        │   (Port 3000)     │               │    (Port 3001)    │
        │  Static + SSR UI  │               │ Playwright + CDP  │
        └───────────────────┘               └─────────┬─────────┘
                                                      │
                                                      ▼
                                            ┌───────────────────┐
                                            │ Persistent Volume │
                                            │  /data/profiles/  │
                                            │  (Cookies/Auth/   │
                                            │   IndexedDB/Tabs) │
                                            └───────────────────┘
```

---

## 3. Quick Start (One-Command Deployment)

### Step 1: Clone Repository on Your VM
```bash
git clone https://github.com/Jorataa/Browserrata.git /opt/browserrata
cd /opt/browserrata
```

### Step 2: Configure Production Environment
```bash
cp .env.production.example .env.production
nano .env.production
```

Set your production domain and email:
```ini
DOMAIN=browser.yourdomain.com
ACME_EMAIL=admin@yourdomain.com
DATA_PATH=./data
MAX_SESSIONS=10
SESSION_DURATION_MS=0
SESSION_IDLE_TIMEOUT_MS=1800000
ALLOW_PRIVATE_NETWORKS=false
```

### Step 3: Run One-Command Deployment
```bash
./scripts/deploy-prod.sh
```

The script will:
1. Validate Docker and Docker Compose prerequisites.
2. Create an automated pre-deployment backup of any existing profile data.
3. Validate and migrate storage schemas non-destructively.
4. Build optimized production containers.
5. Launch the Caddy proxy, Next.js frontend, and Playwright worker.
6. Wait for all container healthchecks to pass.

---

## 4. Persistent Profile Storage & Data Safety

All long-lived user browser state is stored in the host directory:
```text
/opt/browserrata/data/
├── profiles/
│   └── <profile-uuid>/
│       ├── meta.json         # Profile metadata & lastUrl
│       ├── bookmarks.json    # User bookmarks
│       ├── history.json      # Browsing history
│       └── userData/         # Chromium cookies, IndexedDB, localStorage, cache
└── uploads/                  # Temporary isolated file transfer quarantine
```

### Automated Daily Backups
Add a cron job to back up browser profiles daily at 3:00 AM:
```bash
crontab -e
```
Add line:
```cron
0 3 * * * /opt/browserrata/scripts/backup.sh >> /var/log/browserrata_backup.log 2>&1
```

### Manual Backup
```bash
./scripts/backup.sh
```

### Restoring from Backup
```bash
./scripts/restore.sh backups/browserrata_backup_20260817_154131.tar.gz
```

---

## 5. Security Hardening Checklist

1. **Firewall (UFW)**:
   ```bash
   sudo ufw allow 22/tcp
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw enable
   ```
2. **SSRF Blocking**:
   Ensure `ALLOW_PRIVATE_NETWORKS=false` in `.env.production` to prevent remote Chromium from accessing internal VM services (`127.0.0.1`, `10.0.0.0/8`, `192.168.0.0/16`, `169.254.169.254`).
3. **Log Rotation**:
   Docker Compose is configured with `max-size: "10m"` and `max-file: "5"` to prevent disk exhaustion.
4. **Shared Memory**:
   `shm_size: '2gb'` is configured on `browser-worker` to prevent browser rendering crashes on heavy web pages.

---

## 6. Service Management & Troubleshooting

| Action | Command |
|---|---|
| View container status | `docker compose -f docker-compose.prod.yml ps` |
| View live logs | `docker compose -f docker-compose.prod.yml logs -f` |
| Restart all services | `docker compose -f docker-compose.prod.yml restart` |
| Stop all services | `docker compose -f docker-compose.prod.yml down` |
| Rebuild and update | `./scripts/deploy-prod.sh` |
| Test backend health | `curl -f https://browser.yourdomain.com/health` |
