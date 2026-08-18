# Security Architecture & Production Hardening Guide

Browserrata is an interactive remote browser MVP built with Playwright and Chromium. Remote browser systems face unique security considerations because they execute arbitrary remote untrusted code inside server-side Chromium instances.

---

## 1. Implemented Protections in MVP

### A. SSRF (Server-Side Request Forgery) Prevention
- **Loopback & Private Address Blocking**: Target URLs pointing to `localhost`, `127.0.0.1`, `::1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, and `0.0.0.0` are blocked by default.
- **Cloud Metadata Defense**: Direct access to AWS/GCP/Azure link-local metadata endpoints (`169.254.169.254`, `metadata.google.internal`) is blocked in the URL validation pipeline.
- **Protocol Whitelisting**: Only standard `http:` and `https:` protocols are permitted. Dangerous schemes like `file://`, `gopher://`, `ftp://`, `data:`, and `chrome://` are strictly rejected.

### B. Session & Resource Isolation
- **Context Sandboxing**: Every user session is placed into an isolated Chromium `BrowserContext` with separate cookie jars, local storage, indexedDB, and cache partitions.
- **Max Duration & Idle Timeouts**: Sessions are limited to a configurable maximum lifespan (`SESSION_DURATION_MS`, default 10 minutes) and idle timeout (`IDLE_TIMEOUT_MS`, default 5 minutes).
- **Sweep Cleaner**: An automatic garbage collection loop checks for expired or abandoned browser contexts every 10 seconds and forcibly closes zombie processes.
- **Concurrency Safeguards**: Active session counts are hard-capped (`MAX_SESSIONS`) to prevent resource exhaustion (OOM/CPU starvation).
- **Coordinate & Viewport Clamping**: Frontend input coordinates and viewport dimensions are bounded to safe integer ranges (`480x320` to `1920x1080`).

### C. Container Isolation
- No host root filesystems or sensitive system paths (`/etc`, `/var/run/docker.sock`, `/home`) are mounted into browser containers.
- Ephemeral shared memory (`shm_size: 2gb`) prevents Chromium renderer crashes without exposing host storage.

---

## 2. Production Hardening Roadmap (Pre-Public Launch Checklist)

Before deploying this architecture to untrusted public users in a multi-tenant production environment, implement the following:

### 1. Kernel-Level MicroVM / gVisor Sandboxing
- **Risk**: Chromium zero-day sandbox escapes (`CVE-2023-xxxx`) could compromise the underlying host kernel.
- **Mitigation**: Run browser workers inside **gVisor (runsc)** or **Firecracker microVMs** (e.g. AWS Fargate with custom isolation, or Fly.io Machines).

### 2. DNS Rebinding Protections
- **Risk**: An attacker registers a domain `evil.com` whose DNS initially resolves to a public IP to pass URL validation, but then resolves to `169.254.169.254` or `127.0.0.1` when Chromium connects.
- **Mitigation**: Route Chromium egress traffic through a dedicated forward proxy (e.g., Squid, Envoy, or Smokescreen) that resolves DNS at connect-time and rejects private destinations.

### 3. Outbound Egress Firewall & Network Policies
- **Risk**: A compromised browser could attempt port scans against adjacent VPC services.
- **Mitigation**: Configure strict Kubernetes NetworkPolicies / Docker egress rules allowing only outbound ports `80` and `443` to non-RFC1918 IPs.

### 4. Abuse Prevention & Captcha
- **Risk**: Automated bots spinning up remote browsers for spam, crypto mining, or DDoS.
- **Mitigation**:
  - Cloudflare Turnstile / reCAPTCHA v3 on the `CREATE_SESSION` endpoint.
  - IP-based rate limiting (e.g., max 3 sessions / 10 minutes per IP).
  - WebSockets origin validation (`Origin` header checks).

### 5. Content Security & File Downloads
- Disable file downloads by default (`page.setDownloadBehavior('deny')`) or quarantine all downloads into disposable memory buffers scanned by ClamAV before passing to the user.
