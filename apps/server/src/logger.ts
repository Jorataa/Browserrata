type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwd',
  'token',
  'authorization',
  'auth',
  'cookie',
  'secret',
  'apikey',
  'api_key',
  'credential',
]);

function sanitizeLogObject(obj: unknown, depth = 0): unknown {
  if (depth > 4 || obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeLogObject(item, depth + 1));
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeLogObject(value, depth + 1);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

class Logger {
  private format(level: LogLevel, message: string, meta?: Record<string, unknown>): string {
    const timestamp = new Date().toISOString();
    const sanitizedMeta = meta ? sanitizeLogObject(meta) : undefined;
    const metaStr = sanitizedMeta ? ` ${JSON.stringify(sanitizedMeta)}` : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${metaStr}`;
  }

  debug(message: string, meta?: Record<string, unknown>): void {
    if (process.env.DEBUG || process.env.NODE_ENV === 'development') {
      console.debug(this.format('debug', message, meta));
    }
  }

  info(message: string, meta?: Record<string, unknown>): void {
    console.info(this.format('info', message, meta));
  }

  warn(message: string, meta?: Record<string, unknown>): void {
    console.warn(this.format('warn', message, meta));
  }

  error(message: string, error?: unknown, meta?: Record<string, unknown>): void {
    let errorDetails: Record<string, unknown> = { ...(meta || {}) };
    if (error instanceof Error) {
      errorDetails = {
        ...errorDetails,
        errorMessage: error.message,
        stack: error.stack?.split('\n').slice(0, 3).join(' | '),
      };
    } else if (error) {
      errorDetails = { ...errorDetails, errorRaw: String(error) };
    }
    console.error(this.format('error', message, errorDetails));
  }
}

export const logger = new Logger();
