import crypto from 'crypto';
import { Browser, chromium } from 'playwright';
import { ViewportSize } from '@browserrata/shared';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { BrowserSession } from './BrowserSession.js';
import { profileStorage } from '../storage/FileSystemProfileStorage.js';

export class SessionManager {
  private sessions = new Map<string, BrowserSession>();
  private sharedBrowser: Browser | null = null;
  private cleanupIntervalTimer: NodeJS.Timeout | null = null;
  private isShuttingDown = false;

  constructor() {
    this.startCleanupTimer();
  }

  public async initialize(): Promise<void> {
    this.isShuttingDown = false;
    try {
      // 1. Initialize persistent profile storage
      await profileStorage.initialize();

      // 2. Launch shared Chromium instance for ephemeral contexts
      logger.info('Launching shared Chromium instance for ephemeral session contexts...');
      this.sharedBrowser = await chromium.launch({
        headless: config.headless,
        args: config.chromiumArgs,
      });
      logger.info('Shared Chromium instance ready');
    } catch (err) {
      logger.error('Failed to launch Chromium instance', err);
      throw err;
    }
  }

  public generateSessionId(): string {
    return crypto.randomUUID();
  }

  public getActiveSessionCount(): number {
    return this.sessions.size;
  }

  public getSession(sessionId: string): BrowserSession | undefined {
    return this.sessions.get(sessionId);
  }

  public getSessionByProfileId(profileId: string): BrowserSession | undefined {
    for (const session of this.sessions.values()) {
      if (session.profileId === profileId) {
        return session;
      }
    }
    return undefined;
  }

  public isProfileActive(profileId: string): boolean {
    return this.getSessionByProfileId(profileId) !== undefined;
  }

  public async stopProfileSession(profileId: string, reason = 'user_stopped_browser'): Promise<boolean> {
    const session = this.getSessionByProfileId(profileId);
    if (!session) return false;
    return this.terminateSession(session.sessionId, reason);
  }

  public getAllSessions(): BrowserSession[] {
    return Array.from(this.sessions.values());
  }

  public async createSession(options: {
    url?: string;
    viewport?: ViewportSize;
    profileId?: string;
  } = {}): Promise<BrowserSession> {
    if (this.isShuttingDown) {
      throw new Error('Server is shutting down');
    }

    // 1. If a persistent profile is requested and already running, reconnect / reuse it
    if (options.profileId) {
      const existingSession = this.getSessionByProfileId(options.profileId);
      if (existingSession) {
        logger.info('Reusing active browser session for persistent profile', {
          profileId: options.profileId,
          sessionId: existingSession.sessionId,
        });
        existingSession.touch();
        if (
          options.url &&
          options.url !== 'about:blank' &&
          options.url !== existingSession.getNavigationState().url
        ) {
          await existingSession.navigate(options.url).catch(() => {});
        }
        return existingSession;
      }
    }

    if (this.sessions.size >= config.maxSessions) {
      throw new Error(`Maximum concurrent sessions limit reached (${config.maxSessions})`);
    }

    const sessionId = this.generateSessionId();
    logger.info('Creating new browser session', {
      sessionId,
      url: options.url,
      profileId: options.profileId,
    });

    const session = new BrowserSession({
      sessionId,
      profileId: options.profileId,
      initialUrl: options.url,
      viewport: options.viewport,
      onClosed: () => {
        this.sessions.delete(sessionId);
        logger.info('Session removed from registry', { sessionId, remaining: this.sessions.size });
      },
    });

    this.sessions.set(sessionId, session);

    try {
      // If ephemeral (no profileId), use shared browser; if persistent profile, launchPersistentContext is used inside session
      await session.initialize(options.profileId ? undefined : this.sharedBrowser || undefined);
      return session;
    } catch (err) {
      this.sessions.delete(sessionId);
      await session.destroy('initialization_error');
      throw err;
    }
  }

  public async terminateSession(sessionId: string, reason = 'user_terminated'): Promise<boolean> {
    const session = this.sessions.get(sessionId);
    if (!session) return false;

    this.sessions.delete(sessionId);
    await session.destroy(reason);
    return true;
  }

  private startCleanupTimer(): void {
    if (this.cleanupIntervalTimer) clearInterval(this.cleanupIntervalTimer);

    this.cleanupIntervalTimer = setInterval(() => {
      this.sweepExpiredSessions();
    }, 10000);
    this.cleanupIntervalTimer.unref();
  }

  public async sweepExpiredSessions(): Promise<void> {
    const now = Date.now();
    for (const [id, session] of this.sessions.entries()) {
      if (session.isExpired()) {
        const isDuration = config.sessionDurationMs > 0 && now >= session.expiresAt;
        const reason = isDuration ? 'max_duration_exceeded' : 'idle_timeout';
        logger.info(
          'Suspending browser session to conserve resources (profile state preserved on disk)',
          { sessionId: id, profileId: session.profileId, reason }
        );
        this.sessions.delete(id);
        await session.destroy(reason).catch((err) => {
          logger.error('Error suspending expired session', err, { sessionId: id });
        });
      }
    }
  }

  public async shutdown(): Promise<void> {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;
    logger.info('Shutting down SessionManager, terminating all active sessions...');

    if (this.cleanupIntervalTimer) {
      clearInterval(this.cleanupIntervalTimer);
      this.cleanupIntervalTimer = null;
    }

    const activeSessions = Array.from(this.sessions.values());
    this.sessions.clear();

    await Promise.all(
      activeSessions.map((session) => session.destroy('server_shutdown').catch(() => {}))
    );

    if (this.sharedBrowser) {
      await this.sharedBrowser.close().catch(() => {});
      this.sharedBrowser = null;
    }

    logger.info('All sessions cleaned up and Chromium closed');
  }
}

export const sessionManager = new SessionManager();
