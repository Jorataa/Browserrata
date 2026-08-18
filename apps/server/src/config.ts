import dotenv from 'dotenv';
import path from 'path';

// Load .env if present
dotenv.config();

export interface ServerConfig {
  port: number;
  host: string;
  corsOrigin: string;
  maxSessions: number;
  sessionDurationMs: number;
  idleTimeoutMs: number;
  heartbeatIntervalMs: number;
  heartbeatTimeoutMs: number;
  allowPrivateNetworks: boolean;
  screencastQuality: number;
  screencastFormat: 'jpeg' | 'png';
  screencastEveryNthFrame: number;
  headless: boolean;
  chromiumArgs: string[];
}

export const config: ServerConfig = {
  port: parseInt(process.env.PORT || '3001', 10),
  host: process.env.HOST || '0.0.0.0',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  maxSessions: parseInt(process.env.MAX_SESSIONS || '10', 10),
  // Default: 0 = unlimited active session duration (persists while user is actively connected)
  sessionDurationMs: parseInt(process.env.SESSION_DURATION_MS || process.env.SESSION_MAX_DURATION_MS || '0', 10),
  // Default: 30 minutes of complete inactivity before resource-saving idle suspension
  idleTimeoutMs: parseInt(process.env.SESSION_IDLE_TIMEOUT_MS || process.env.IDLE_TIMEOUT_MS || `${30 * 60 * 1000}`, 10),
  heartbeatIntervalMs: 15 * 1000, // 15s
  heartbeatTimeoutMs: 45 * 1000, // 45s
  allowPrivateNetworks: process.env.ALLOW_PRIVATE_NETWORKS === 'true' || process.env.NODE_ENV === 'development',
  screencastQuality: parseInt(process.env.SCREENCAST_QUALITY || '75', 10),
  screencastFormat: 'jpeg',
  screencastEveryNthFrame: 1,
  headless: process.env.HEADLESS !== 'false',
  chromiumArgs: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--disable-accelerated-2d-canvas',
    '--no-first-run',
    '--disable-breakpad',
    '--disable-component-update',
    '--disable-hang-monitor',
    '--disable-popup-blocking',
    '--disable-prompt-on-repost',
    '--force-color-profile=srgb',
    '--metrics-recording-only',
    '--safebrowsing-disable-auto-update',
    '--password-store=basic',
    '--use-mock-keychain',
    '--disable-blink-features=AutomationControlled',
  ],
};
