export interface URLValidationResult {
  isValid: boolean;
  normalizedUrl?: string;
  error?: string;
}

// Regex for private / loopback / link-local IP addresses
const IPV4_LOOPBACK = /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
const IPV4_PRIVATE_10 = /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
const IPV4_PRIVATE_172 = /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/;
const IPV4_PRIVATE_192 = /^192\.168\.\d{1,3}\.\d{1,3}$/;
const IPV4_LINK_LOCAL = /^169\.254\.\d{1,3}\.\d{1,3}$/; // Cloud metadata / link-local
const IPV4_ZERO = /^0\.0\.0\.0$/;

const FORBIDDEN_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'instance-data',
]);

/**
 * Normalizes user input into a valid HTTP/HTTPS URL.
 * e.g., "example.com" -> "https://example.com"
 * "http://localhost:3000" -> "http://localhost:3000"
 * "hello world" -> "https://www.google.com/search?q=hello%20world"
 */
export function normalizeUrl(input: string): string {
  let trimmed = input.trim();
  if (!trimmed) {
    return 'https://google.com';
  }

  // If already has a scheme (http://, https://, file://, ftp://, etc.), preserve it
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    return trimmed;
  }

  // If it starts with localhost, 127.0.0.1, or 0.0.0.0 (with optional port/path)
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/.*)?$/i.test(trimmed)) {
    return `http://${trimmed}`;
  }

  // If input contains spaces or has no dot or port (search query)
  if (trimmed.includes(' ') || (!trimmed.includes('.') && !trimmed.includes(':'))) {
    return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
  }

  return `https://${trimmed}`;
}

/**
 * Checks if a hostname points to a private/local/metadata network address
 */
export function isPrivateAddress(hostname: string): boolean {
  const lowerHost = hostname.toLowerCase();

  if (FORBIDDEN_HOSTNAMES.has(lowerHost)) {
    return true;
  }

  if (
    lowerHost === '::1' ||
    lowerHost === '[::1]' ||
    lowerHost === '0:0:0:0:0:0:0:1' ||
    lowerHost.startsWith('fe80:') ||
    lowerHost.startsWith('[fe80:') ||
    lowerHost.startsWith('fc00:') ||
    lowerHost.startsWith('[fc00:') ||
    lowerHost.startsWith('fd00:') ||
    lowerHost.startsWith('[fd00:') ||
    lowerHost.includes('::ffff:')
  ) {
    return true;
  }

  if (
    IPV4_LOOPBACK.test(lowerHost) ||
    IPV4_PRIVATE_10.test(lowerHost) ||
    IPV4_PRIVATE_172.test(lowerHost) ||
    IPV4_PRIVATE_192.test(lowerHost) ||
    IPV4_LINK_LOCAL.test(lowerHost) ||
    IPV4_ZERO.test(lowerHost)
  ) {
    return true;
  }

  // Check hex/octal or weird IPv4 encodings (e.g. 0177.0.0.1 or 2130706433)
  if (/^\d+$/.test(lowerHost)) {
    return true;
  }

  return false;
}

/**
 * Validates a target URL for security and protocol compliance.
 */
export function validateTargetUrl(
  input: string,
  options: { allowPrivateNetworks?: boolean } = {}
): URLValidationResult {
  const allowPrivate = options.allowPrivateNetworks ?? false;
  const normalized = normalizeUrl(input);

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      isValid: false,
      error: 'Invalid URL format. Please enter a valid web address.',
    };
  }

  // Protocol check: only http: and https: are allowed
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      isValid: false,
      error: `Unsupported protocol "${parsed.protocol}". Only HTTP and HTTPS URLs are allowed.`,
    };
  }

  // Host check
  if (!parsed.hostname) {
    return {
      isValid: false,
      error: 'URL must contain a valid hostname.',
    };
  }

  // SSRF protection
  if (!allowPrivate && isPrivateAddress(parsed.hostname)) {
    return {
      isValid: false,
      error: 'Access to internal, loopback, or private network addresses is blocked for security.',
    };
  }

  return {
    isValid: true,
    normalizedUrl: parsed.toString(),
  };
}

/**
 * Classifies a navigation failure into a specific user-friendly reason.
 */
export function classifyNavigationError(
  err: unknown,
  targetUrl: string
): import('./types').NavigationErrorDetails {
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  const lower = rawMsg.toLowerCase();

  // 1. DNS / Name resolution errors
  if (
    lower.includes('err_name_not_resolved') ||
    lower.includes('enotfound') ||
    lower.includes('dns') ||
    lower.includes('name resolution')
  ) {
    return {
      kind: 'unreachable',
      title: 'Unable to reach this website',
      message: 'The server DNS address could not be found. Check your spelling or internet connection.',
      targetUrl,
      rawError: rawMsg,
    };
  }

  // 2. Connection refused / Offline server
  if (
    lower.includes('err_connection_refused') ||
    lower.includes('econnrefused') ||
    lower.includes('connection refused')
  ) {
    return {
      kind: 'connection_refused',
      title: 'Unable to connect to this website',
      message: 'The server refused the connection or is currently offline.',
      targetUrl,
      rawError: rawMsg,
    };
  }

  // 3. Timeout
  if (
    lower.includes('err_timed_out') ||
    lower.includes('timeout') ||
    lower.includes('etimedout') ||
    lower.includes('timed out')
  ) {
    return {
      kind: 'timeout',
      title: 'Website took too long to respond',
      message: 'The connection timed out while loading the page.',
      targetUrl,
      rawError: rawMsg,
    };
  }

  // 4. Blocked from embedding / CSP / Frame restrictions
  if (
    lower.includes('frame-ancestors') ||
    lower.includes('x-frame-options') ||
    lower.includes('blocked from embedding') ||
    lower.includes('cannot be embedded')
  ) {
    return {
      kind: 'blocked_embedding',
      title: 'Unable to display this website',
      message: 'This website does not allow embedded browsers. Try opening it directly.',
      targetUrl,
      rawError: rawMsg,
    };
  }

  // 5. Blocked private / security
  if (
    lower.includes('internal, loopback, or private') ||
    lower.includes('ssrf') ||
    lower.includes('blocked for security')
  ) {
    return {
      kind: 'blocked_security',
      title: 'Access blocked for security',
      message: 'Access to private or local network addresses is restricted.',
      targetUrl,
      rawError: rawMsg,
    };
  }

  // 6. SSL / Certificate errors
  if (
    lower.includes('err_cert') ||
    lower.includes('certificate') ||
    lower.includes('ssl')
  ) {
    return {
      kind: 'ssl_error',
      title: 'Security certificate error',
      message: 'The website security certificate could not be verified.',
      targetUrl,
      rawError: rawMsg,
    };
  }

  // 7. Invalid URL
  if (
    lower.includes('invalid url') ||
    lower.includes('unsupported protocol') ||
    lower.includes('valid hostname')
  ) {
    return {
      kind: 'invalid_url',
      title: 'Invalid web address',
      message: 'Please enter a valid URL.',
      targetUrl,
      rawError: rawMsg,
    };
  }

  // 8. General network / application error
  return {
    kind: 'network_error',
    title: 'Unable to load this page',
    message: rawMsg || 'The server encountered an error while loading the page.',
    targetUrl,
    rawError: rawMsg,
  };
}
