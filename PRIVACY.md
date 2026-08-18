# Browserrata Privacy Policy & Data Architecture

## Overview
Browserrata is designed with a **privacy-first, user-data-safety** philosophy. This document details how user data, session state, browser profiles, and creator assets are managed, protected, and isolated.

---

## 1. Browser Profile & Data Architecture

Browserrata enables persistent cloud browsing environments. Each user profile contains:
- **Cookies, LocalStorage & IndexedDB**: Managed by Chromium inside an isolated `userData/` directory for each profile.
- **Bookmarks**: Stored as structured JSON (`bookmarks.json`) isolated strictly per profile ID.
- **Browsing History**: Stored as structured JSON (`history.json`) isolated strictly per profile ID with user-controlled clear capabilities.
- **Profile Metadata**: Name, UI theme color, timestamps, and active tab URL restore state (`meta.json`).

### Storage Location
```
data/
└── profiles/
    └── <profile-uuid>/
        ├── meta.json
        ├── bookmarks.json
        ├── history.json
        └── userData/           <-- Isolated Chromium LevelDB, cookies, storage
```

---

## 2. Multi-Profile & Cross-User Data Isolation

- **Process & Context Segregation**: Profile sessions run in independent Chromium contexts. Each persistent session mounts solely its own `userData/` folder.
- **ID Sanitization**: All profile and session identifiers are sanitized against path traversal (`[^a-zA-Z0-9_-]`), guaranteeing that operations on Profile A cannot access, read, or modify Profile B's files.
- **Zero Shared Profile State**: No bookmarks, history, or cookies are shared across different profile IDs.

---

## 3. Controlled File Upload Privacy & Temporary Storage

- **Isolated Per-Session Directories**: Temporary file uploads are written into `data/uploads/<sessionId>/`.
- **Automatic Lifecycle Cleanup**:
  1. Once injected into the remote browser's file input/chooser, files are scheduled for automatic deletion within 5 seconds.
  2. When a browser session terminates or times out, the entire session upload folder is purged immediately.
- **Local Host Security**: The remote browser has no access to the user's host machine filesystem (e.g. Chromebook local drive). File transfer is mediated through an authorized REST endpoint with strict format checks.

---

## 4. Log Sanitization & Secrets Protection

- **Automated Field Redaction**: The internal logger automatically redacts sensitive keywords (`password`, `token`, `authorization`, `cookie`, `secret`, `api_key`, `credential`) before writing to stdout or logs.
- **No Keystroke Logging**: User keystrokes sent over WebSockets for typing into remote pages are handled in-memory and are never logged to disk or console.

---

## 5. Creator Data & Repository Hygiene

- **Git Exclusions**: Persistent user data (`data/`), backup snapshots (`backups/`), and local environment secrets (`.env*`) are strictly ignored in `.gitignore`.
- **Safe Backup Rule**: Any maintenance or schema updates must perform non-destructive backups before applying changes.
