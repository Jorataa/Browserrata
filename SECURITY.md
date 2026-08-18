# Browserrata Security Policy & Threat Model

## 1. Security Architecture Overview
Browserrata executes remote Chromium browser instances on behalf of web clients. Security and isolation are paramount to preventing server compromise, unauthorized access, and cross-session contamination.

---

## 2. Server-Side Request Forgery (SSRF) Mitigations

The remote browser and validation engine enforce strict SSRF filters against destination URLs:
- **Private IPv4 Subnets Blocked**:
  - `127.0.0.0/8` (Loopback)
  - `10.0.0.0/8` (Private Class A)
  - `172.16.0.0/12` (Private Class B)
  - `192.168.0.0/16` (Private Class C)
  - `169.254.0.0/16` (Link-local & AWS/GCP/Azure metadata services)
  - `0.0.0.0/8`
- **IPv6 Ranges Blocked**:
  - `::1` (Loopback)
  - `fe80::/10` (Link-local)
  - `fc00::/7` & `fd00::/8` (Unique local)
  - `::ffff:0:0/96` (IPv4-mapped IPv6 addresses)
- **Hostnames Blocked**:
  - `localhost`, `localhost.localdomain`, `metadata.google.internal`, `instance-data`
- **Protocol Restrictions**: Only `http:` and `https:` protocols are permitted. `file://`, `ftp://`, `gopher://`, `dict://`, and custom URI schemes are strictly blocked.

---

## 3. Secure File Upload & Transfer Engine

When remote web applications invoke file selection dialogs (e.g. image upload forms):
- **Path Traversal Protection**: Uploaded filenames are sanitized using `path.basename()` and regex replacement (`[^a-zA-Z0-9._-]`), prefixed with random cryptographically secure hex identifiers.
- **Extension Whitelisting / Blacklist Enforcement**: Disallowed extensions (`.sh`, `.exe`, `.bat`, `.cmd`, `.js`, `.py`, `.bin`, `.elf`, `.msi`, `.so`, `.dll`) are rejected.
- **Size Restrictions**: File payloads are strictly capped at 25 MB.
- **Isolated Per-Session Sandboxes**: Files reside in `data/uploads/<sessionId>/` with restricted directory permissions (`0700`).
- **Ephemerality**: Files are deleted 5 seconds after injection into the browser DOM, and the session upload directory is deleted upon session termination.

---

## 4. Browser Sandbox & Execution Environment

- **Chromium Sandbox**: Browser instances are launched with standard Chromium security flags.
- **Persistent Context Isolation**: Each persistent profile mounts its own isolated `userDataDir`. Contexts are closed cleanly to flush LevelDB structures without leaking state across profiles.
- **CDP Screencast Stream**: Video streaming occurs exclusively through CDP `Page.startScreencast` with JPEG compression and frame acknowledgment, preventing unbounded memory consumption.
- **Session Duration & Idle Limits**: Sessions are capped at 10 minutes maximum duration and automatically terminated after 2 minutes of inactivity.

---

## 5. Reporting Security Issues

If you discover a security vulnerability within Browserrata, please submit an issue or contact the maintainers with reproducible steps. Do not include sensitive exploit payloads in public forums.
