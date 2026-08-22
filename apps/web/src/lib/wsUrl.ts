export const STORAGE_KEY_CUSTOM_SERVER = 'browserrata_custom_server_endpoint';

// Hardcoded fallback: used only when NEXT_PUBLIC_WS_URL/NEXT_PUBLIC_API_URL are not
// available at runtime (Vercel's vercel.json "env" does not reliably inline
// NEXT_PUBLIC_* into the Next.js client build — dashboard Project Settings env vars
// are the only fully reliable path, but this constant guards against that gap so the
// app never silently falls back to same-origin, which is never a valid backend).
const PRODUCTION_BACKEND_WS = 'wss://browserrata-backend-production.up.railway.app/ws';
const PRODUCTION_BACKEND_API = 'https://browserrata-backend-production.up.railway.app';

export function getCustomServerEndpoint(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    // Check URL query parameters first (e.g. ?server=https://my-server.com or ?ws=wss://...)
    const params = new URLSearchParams(window.location.search);
    const queryServer = params.get('server') || params.get('ws') || params.get('backend');
    if (queryServer) {
      localStorage.setItem(STORAGE_KEY_CUSTOM_SERVER, queryServer);
      return queryServer;
    }
    return localStorage.getItem(STORAGE_KEY_CUSTOM_SERVER);
  } catch {
    return null;
  }
}

export function setCustomServerEndpoint(endpoint: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (endpoint && endpoint.trim()) {
      localStorage.setItem(STORAGE_KEY_CUSTOM_SERVER, endpoint.trim());
    } else {
      localStorage.removeItem(STORAGE_KEY_CUSTOM_SERVER);
    }
  } catch {
    // Ignore localStorage errors
  }
}

export function getDefaultWsUrl(): string {
  if (typeof window === 'undefined') {
    return process.env.NEXT_PUBLIC_WS_URL || PRODUCTION_BACKEND_WS;
  }

  // 1. Custom configured server endpoint
  const custom = getCustomServerEndpoint();
  if (custom) {
    let trimmed = custom.trim();
    // Normalize to WebSocket URL
    if (trimmed.startsWith('https://')) {
      trimmed = trimmed.replace(/^https:\/\//, 'wss://');
    } else if (trimmed.startsWith('http://')) {
      trimmed = trimmed.replace(/^http:\/\//, 'ws://');
    } else if (!trimmed.startsWith('ws://') && !trimmed.startsWith('wss://')) {
      trimmed = `wss://${trimmed}`;
    }
    if (!trimmed.endsWith('/ws')) {
      trimmed = trimmed.replace(/\/+$/, '') + '/ws';
    }
    return trimmed;
  }

  const { protocol, host, hostname, port } = window.location;
  const isSecure = protocol === 'https:';
  const wsProtocol = isSecure ? 'wss:' : 'ws:';

  // 2. GitHub Codespaces: rewrite port subdomain -3000 to -3001
  if (hostname.includes('app.github.dev') || hostname.includes('githubpreview.dev')) {
    const backendHostname = hostname.replace(/-\d+(\..+)$/, '-3001$1');
    return `${wsProtocol}//${backendHostname}/ws`;
  }

  // 3. Explicit custom env var
  if (
    process.env.NEXT_PUBLIC_WS_URL &&
    !process.env.NEXT_PUBLIC_WS_URL.includes('localhost') &&
    !process.env.NEXT_PUBLIC_WS_URL.includes('127.0.0.1')
  ) {
    return process.env.NEXT_PUBLIC_WS_URL;
  }

  // 4. If accessed on port 3000 locally, target port 3001
  if (port === '3000') {
    return `${wsProtocol}//${hostname}:3001/ws`;
  }

  // 5. Vercel deployments never host the backend themselves — same-origin would
  // point back at Vercel and always fail. Use the known production backend.
  if (hostname.endsWith('.vercel.app')) {
    return PRODUCTION_BACKEND_WS;
  }

  // 6. Default: connect to /ws on the current origin (e.g. port 3001 unified server or tunnel)
  return `${wsProtocol}//${host}/ws`;
}

export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    return process.env.NEXT_PUBLIC_API_URL || PRODUCTION_BACKEND_API;
  }

  // 1. Custom configured server endpoint
  const custom = getCustomServerEndpoint();
  if (custom) {
    let trimmed = custom.trim();
    // Normalize to HTTP/HTTPS URL
    if (trimmed.startsWith('wss://')) {
      trimmed = trimmed.replace(/^wss:\/\//, 'https://');
    } else if (trimmed.startsWith('ws://')) {
      trimmed = trimmed.replace(/^ws:\/\//, 'http://');
    } else if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      trimmed = `https://${trimmed}`;
    }
    trimmed = trimmed.replace(/\/ws$/, '').replace(/\/+$/, '');
    return trimmed;
  }

  const { protocol, host, hostname, port } = window.location;

  // 2. GitHub Codespaces
  if (hostname.includes('app.github.dev') || hostname.includes('githubpreview.dev')) {
    const backendHostname = hostname.replace(/-\d+(\..+)$/, '-3001$1');
    return `${protocol}//${backendHostname}`;
  }

  // 3. Explicit custom env var
  if (
    process.env.NEXT_PUBLIC_API_URL &&
    !process.env.NEXT_PUBLIC_API_URL.includes('localhost') &&
    !process.env.NEXT_PUBLIC_API_URL.includes('127.0.0.1')
  ) {
    return process.env.NEXT_PUBLIC_API_URL;
  }

  // 4. If accessed on port 3000 locally, target port 3001
  if (port === '3000') {
    return `${protocol}//${hostname}:3001`;
  }

  // 5. Vercel deployments never host the backend themselves — same-origin would
  // point back at Vercel and always fail. Use the known production backend.
  if (hostname.endsWith('.vercel.app')) {
    return PRODUCTION_BACKEND_API;
  }

  // 6. Default: same origin
  return `${protocol}//${host}`;
}
