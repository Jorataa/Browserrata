export function getDefaultWsUrl(): string {
  if (typeof window === 'undefined') {
    return process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3001/ws';
  }

  const { protocol, host, hostname, port } = window.location;
  const isSecure = protocol === 'https:';
  const wsProtocol = isSecure ? 'wss:' : 'ws:';

  // 1. GitHub Codespaces: rewrite port subdomain -3000 to -3001
  if (hostname.includes('app.github.dev') || hostname.includes('githubpreview.dev')) {
    const backendHostname = hostname.replace(/-\d+(\..+)$/, '-3001$1');
    return `${wsProtocol}//${backendHostname}/ws`;
  }

  // 2. Explicit custom env var
  if (
    process.env.NEXT_PUBLIC_WS_URL &&
    !process.env.NEXT_PUBLIC_WS_URL.includes('localhost') &&
    !process.env.NEXT_PUBLIC_WS_URL.includes('127.0.0.1')
  ) {
    return process.env.NEXT_PUBLIC_WS_URL;
  }

  // 3. If accessed on port 3000 locally, target port 3001
  if (port === '3000') {
    return `${wsProtocol}//${hostname}:3001/ws`;
  }

  // 4. Default: connect to /ws on the current origin (e.g. port 3001 unified server or tunnel)
  return `${wsProtocol}//${host}/ws`;
}

export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  }

  const { protocol, host, hostname, port } = window.location;

  // 1. GitHub Codespaces
  if (hostname.includes('app.github.dev') || hostname.includes('githubpreview.dev')) {
    const backendHostname = hostname.replace(/-\d+(\..+)$/, '-3001$1');
    return `${protocol}//${backendHostname}`;
  }

  // 2. If accessed on port 3000 locally, target port 3001
  if (port === '3000') {
    return `${protocol}//${hostname}:3001`;
  }

  // 3. Default: same origin
  return `${protocol}//${host}`;
}
