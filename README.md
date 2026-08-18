# Browserrata — Remote Browser MVP

An interactive remote Chromium browser streaming system built with Next.js, Node.js, Playwright, and WebSockets.

Users can launch an isolated remote browser session directly from their web browser, stream low-latency visual frames, and interact in real-time with full mouse, keyboard, and navigation fidelity.

---

## Features

- **Interactive Remote Chromium**: Stream headless Chromium compositor frames via CDP screencast with zero client plugins required.
- **Bi-directional Input Forwarding**: Accurate coordinate mapping for mouse move, left/right/middle click, double click, and mouse wheel scrolling.
- **Full Keyboard Support**: Forward keydown/keyup events, special keys, shortcuts, and an integrated Text Paste modal tool.
- **Browser Chrome Controls**: Address bar with URL normalization, back, forward, reload, resolution picker, latency (RTT) diagnostics, and session countdown timer.
- **Isolated Sessions**: Independent `BrowserContext` per user session with separate cookies, cache partitions, and local storage.
- **Lifecycle & Resource Management**: Automatic idle timeouts, max session duration enforcement, and garbage collection sweepers.
- **Security & SSRF Mitigation**: Enforces protocol checks (`http/https`), blocks private network destinations (`127.0.0.1`, RFC1918, link-local metadata `169.254.169.254`), and clamps input bounds.
- **Docker & Docker Compose**: Ready to run with a single command.

---

## Architecture Overview

```text
[ User Browser (Next.js Frontend) ]
                |
    HTTPS / REST | WebSocket (Bi-directional JSON + JPEG Stream)
                v
    [ Session Manager / Node.js Server ]
                |
         Playwright CDP
                v
  [ Isolated Browser Context (Chromium Worker) ]
                |
                v
        [ Target Website ]
```

- **Frontend (`/apps/web`)**: Next.js 14, React 18, Tailwind CSS, TypeScript. Handles frame decoding on HTML5 Canvas, input capture, and browser toolbar controls.
- **Backend (`/apps/server`)**: Node.js, Express, `ws`, Playwright. Manages Chromium instances, CDP screencasting, input translation, and session lifetimes.
- **Shared (`/packages/shared`)**: Shared TypeScript types for WebSocket protocol, URL validation, and configuration constants.

---

## Getting Started

### Prerequisites

- **Node.js**: v20+ (Node v20 or v24 recommended)
- **npm**: v9+
- **Docker & Docker Compose** (optional, for containerized run)

---

### Installation & Local Run (Without Docker)

1. **Clone and install dependencies**:
   ```bash
   git clone https://github.com/Jorataa/Browserrata.git
   cd Browserrata
   npm install
   ```

2. **Install Playwright Chromium browser binary**:
   ```bash
   npx playwright install chromium
   ```

3. **Build the packages**:
   ```bash
   npm run build:shared
   npm run build:server
   npm run build:web
   ```

4. **Start the backend and frontend in development mode**:
   ```bash
   # Terminal 1: Backend & Browser Worker (port 3001)
   npm run dev:server

   # Terminal 2: Web Application (port 3000)
   npm run dev:web
   ```

5. **Open the application**:
   Visit [http://localhost:3000](http://localhost:3000) in your browser.

---

### Running with Docker Compose

Run the entire stack with a single command:

```bash
docker compose up --build
```

- Web UI: `http://localhost:3000`
- Backend API & WebSocket: `http://localhost:3001`
- Health check: `http://localhost:3001/health`

---

## Running Tests

Run the full automated test suite (unit tests, session lifecycle tests, and end-to-end WebSocket browser smoke test):

```bash
npm run test:server
```

Run only the end-to-end smoke test:
```bash
npm run test:e2e
```

---

## Environment Variables

Copy `.env.example` to configure custom parameters:

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Server HTTP & WebSocket port |
| `HOST` | `0.0.0.0` | Bind host |
| `MAX_SESSIONS` | `10` | Maximum concurrent active browser processes allowed |
| `SESSION_DURATION_MS` | `0` (unlimited) | Max active session duration (`0` = no artificial time limit) |
| `SESSION_IDLE_TIMEOUT_MS` | `1800000` (30m) | Inactivity timeout before saving and suspending Chromium process |
| `ALLOW_PRIVATE_NETWORKS` | `false` | Set to `true` to allow navigation to localhost in local dev |
| `SCREENCAST_QUALITY` | `75` | JPEG quality (1-100) for CDP screencast frames |
| `HEADLESS` | `true` | Run Chromium in headless mode |
| `NEXT_PUBLIC_WS_URL` | `ws://localhost:3001/ws` | Backend WebSocket endpoint for frontend |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001` | Backend REST API endpoint |

---

## How Remote Browser Sessions Work

1. **Session Creation**: When the user submits a URL on the landing page or clicks "Launch", the client sends a `CREATE_SESSION` message over WebSocket.
2. **Context Isolation**: The server creates a dedicated `BrowserContext` and `Page` via Playwright with the user's selected resolution.
3. **CDP Screencast Streaming**: Playwright attaches a Chrome DevTools Protocol (`CDPSession`) to the page and executes `Page.startScreencast`. As Chromium renders and repaints the DOM, frame updates are encoded as JPEG and pushed directly over the WebSocket.
4. **Input Forwarding**: Frontend mouse and keyboard events are translated relative to the remote viewport dimensions and executed on `page.mouse` and `page.keyboard`.
5. **Session Cleanup**: If a session reaches its max duration, exceeds idle inactivity, or the user clicks "End", the context and page are closed and garbage collected.

---

## Known Limitations

1. **Audio Streaming**: Audio is not streamed over the CDP screencast protocol in this MVP.
2. **Bandwidth on Heavy Video**: CDP screencast delivers ~30 FPS for typical interactive web browsing; full 60fps 4K video playback is better suited for WebRTC H.264/VP9 encoding in future iterations.
3. **Multi-Tab UI**: Single active tab per session context in the MVP.

---

## Security Documentation

See [docs/SECURITY.md](file:///workspaces/Browserrata/docs/SECURITY.md) for details on SSRF prevention, cloud metadata protection, and the pre-production hardening checklist (microVM sandboxing, DNS rebinding defenses, and egress firewalls).