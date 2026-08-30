import { Browser, BrowserContext, CDPSession, chromium, Page } from 'playwright';
import {
  Bookmark,
  DEFAULT_VIEWPORT,
  KeyboardEventPayload,
  MouseEventPayload,
  NavigationErrorDetails,
  NavigationState,
  ScreenUpdatePayload,
  SessionInfo,
  SessionStatus,
  UploadedFileInfo,
  classifyNavigationError,
  validateTargetUrl,
  ViewportSize,
} from '@browserrata/shared';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { profileStorage } from '../storage/FileSystemProfileStorage.js';
import { fileUploadManager } from '../storage/FileUploadManager.js';

export interface BrowserSessionOptions {
  sessionId: string;
  profileId?: string;
  initialUrl?: string;
  viewport?: ViewportSize;
  onFrame?: (frame: ScreenUpdatePayload) => void;
  onNavigationChanged?: (nav: NavigationState) => void;
  onBookmarksUpdated?: (bookmarks: Bookmark[], isCurrentBookmarked: boolean) => void;
  onFileChooserRequested?: (multiple: boolean) => void;
  onStatusChanged?: (status: SessionStatus) => void;
  onError?: (err: Error) => void;
  onClosed?: () => void;
}

export class BrowserSession {
  public readonly sessionId: string;
  public readonly profileId?: string;
  public profileName?: string;
  public readonly createdAt: number;
  public lastActiveAt: number;
  public expiresAt: number;
  public status: SessionStatus = 'initializing';
  public viewport: ViewportSize;

  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private cdpSession: CDPSession | null = null;

  private isDestroyed = false;
  private isPersistentProfile = false;
  private currentUrl = 'about:blank';
  private pageTitle = 'New Tab';
  private isLoading = false;
  private isCurrentBookmarked = false;
  private activeFileChooser: any = null;
  private isScreencastActive = false;

  private frameCount = 0;
  private lastFpsCalcTime = Date.now();
  private currentFps = 0;

  private onFrame?: (frame: ScreenUpdatePayload) => void;
  private onNavigationChanged?: (nav: NavigationState) => void;
  private onBookmarksUpdated?: (bookmarks: Bookmark[], isCurrentBookmarked: boolean) => void;
  private onFileChooserRequested?: (multiple: boolean) => void;
  private onStatusChanged?: (status: SessionStatus) => void;
  private onError?: (err: Error) => void;
  private onClosed?: () => void;

  constructor(options: BrowserSessionOptions) {
    this.sessionId = options.sessionId;
    this.profileId = options.profileId;
    this.createdAt = Date.now();
    this.lastActiveAt = Date.now();
    this.expiresAt =
      config.sessionDurationMs > 0 ? this.createdAt + config.sessionDurationMs : 0;
    this.viewport = options.viewport || DEFAULT_VIEWPORT;
    this.currentUrl = options.initialUrl || 'about:blank';

    this.onFrame = options.onFrame;
    this.onNavigationChanged = options.onNavigationChanged;
    this.onBookmarksUpdated = options.onBookmarksUpdated;
    this.onFileChooserRequested = options.onFileChooserRequested;
    this.onStatusChanged = options.onStatusChanged;
    this.onError = options.onError;
    this.onClosed = options.onClosed;
  }

  public setCallbacks(callbacks: {
    onFrame?: (frame: ScreenUpdatePayload) => void;
    onNavigationChanged?: (nav: NavigationState) => void;
    onBookmarksUpdated?: (bookmarks: Bookmark[], isCurrentBookmarked: boolean) => void;
    onFileChooserRequested?: (multiple: boolean) => void;
    onStatusChanged?: (status: SessionStatus) => void;
    onError?: (err: Error) => void;
    onClosed?: () => void;
  }): void {
    if (callbacks.onFrame) this.onFrame = callbacks.onFrame;
    if (callbacks.onNavigationChanged) this.onNavigationChanged = callbacks.onNavigationChanged;
    if (callbacks.onBookmarksUpdated) this.onBookmarksUpdated = callbacks.onBookmarksUpdated;
    if (callbacks.onFileChooserRequested) this.onFileChooserRequested = callbacks.onFileChooserRequested;
    if (callbacks.onStatusChanged) this.onStatusChanged = callbacks.onStatusChanged;
    if (callbacks.onError) this.onError = callbacks.onError;
    if (callbacks.onClosed) this.onClosed = callbacks.onClosed;
  }

  public getSessionInfo(): SessionInfo {
    return {
      sessionId: this.sessionId,
      profileId: this.profileId,
      profileName: this.profileName,
      url: this.currentUrl,
      title: this.pageTitle,
      status: this.status,
      createdAt: this.createdAt,
      lastActiveAt: this.lastActiveAt,
      expiresAt: this.expiresAt,
      viewport: this.viewport,
      isBookmarked: this.isCurrentBookmarked,
    };
  }

  private canGoBackState = false;
  private canGoForwardState = false;

  public getNavigationState(): NavigationState {
    return {
      url: this.currentUrl,
      title: this.pageTitle,
      canGoBack: this.canGoBackState,
      canGoForward: this.canGoForwardState,
      isLoading: this.isLoading,
      isBookmarked: this.isCurrentBookmarked,
    };
  }

  public touch(): void {
    this.lastActiveAt = Date.now();
  }

  public isExpired(): boolean {
    const now = Date.now();
    const isDurationExceeded = this.expiresAt > 0 && now >= this.expiresAt;
    const isIdleExceeded =
      config.idleTimeoutMs > 0 && now - this.lastActiveAt >= config.idleTimeoutMs;
    return isDurationExceeded || isIdleExceeded;
  }

  private setStatus(newStatus: SessionStatus): void {
    if (this.status === newStatus || this.isDestroyed) return;
    this.status = newStatus;
    this.onStatusChanged?.(newStatus);
  }

  public async initialize(sharedBrowser?: Browser): Promise<void> {
    try {
      this.setStatus('initializing');
      logger.info('Initializing browser session', {
        sessionId: this.sessionId,
        profileId: this.profileId,
        viewport: this.viewport,
      });

      // 1. If persistent profile is requested, use launchPersistentContext
      if (this.profileId) {
        const profile = await profileStorage.getProfile(this.profileId);
        if (!profile) {
          throw new Error(`Profile ${this.profileId} not found`);
        }
        this.profileName = profile.name;
        this.isPersistentProfile = true;

        // If no explicit URL was passed, restore the profile's last visited URL
        if (
          (!this.currentUrl || this.currentUrl === 'about:blank') &&
          profile.lastUrl &&
          profile.lastUrl !== 'about:blank'
        ) {
          this.currentUrl = profile.lastUrl;
        }

        const userDataDir = profileStorage.getProfileDataDir(this.profileId);
        logger.info('Launching persistent browser context for profile', {
          profileId: this.profileId,
          profileName: this.profileName,
          userDataDir,
        });

        this.context = await chromium.launchPersistentContext(userDataDir, {
          headless: config.headless,
          args: config.chromiumArgs,
          viewport: this.viewport,
          bypassCSP: true,
          ignoreHTTPSErrors: true,
          userAgent:
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          deviceScaleFactor: 1,
          hasTouch: false,
          isMobile: false,
          locale: 'en-US',
          timezoneId: 'America/New_York',
        });

        const pages = this.context.pages();
        this.page = pages.length > 0 ? pages[0] : await this.context.newPage();
      } else if (sharedBrowser) {
        // Ephemeral session context
        this.browser = null;
        this.context = await sharedBrowser.newContext({
          viewport: this.viewport,
          bypassCSP: true,
          ignoreHTTPSErrors: true,
          userAgent:
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          deviceScaleFactor: 1,
        });
        this.page = await this.context.newPage();
      } else {
        this.browser = await chromium.launch({
          headless: config.headless,
          args: config.chromiumArgs,
        });
        this.context = await this.browser.newContext({
          viewport: this.viewport,
          bypassCSP: true,
          ignoreHTTPSErrors: true,
          userAgent:
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          deviceScaleFactor: 1,
        });
        this.page = await this.context.newPage();
      }

      // Configure event listeners on Page
      this.setupPageListeners();

      // Setup CDP screencast
      await this.setupCDPScreencast();

      this.setStatus('ready');

      // Navigate to initial URL if provided
      if (this.currentUrl && this.currentUrl !== 'about:blank') {
        await this.navigate(this.currentUrl).catch((err) => {
          logger.warn('Initial navigation failed', { sessionId: this.sessionId, error: err.message });
        });
      } else if (this.page.url() === 'about:blank') {
        // Render clean, useful browser home page
        await this.page.setContent(`
          <!DOCTYPE html>
          <html lang="en">
            <head>
              <meta charset="utf-8">
              <title>Browser</title>
              <style>
                * { box-sizing: border-box; margin: 0; padding: 0; }
                body {
                  margin: 0;
                  padding: 32px 24px;
                  min-height: 100vh;
                  background-color: #ffffff;
                  display: flex;
                  flex-direction: column;
                  align-items: center;
                  justify-content: center;
                  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                  color: #0f172a;
                  text-align: center;
                }
                .container {
                  max-width: 540px;
                  width: 100%;
                }
                .brand {
                  font-size: 28px;
                  font-weight: 700;
                  color: #0f172a;
                  margin-bottom: 8px;
                  letter-spacing: -0.02em;
                }
                .hint {
                  font-size: 14px;
                  color: #64748b;
                  margin-bottom: 32px;
                }
                .section-title {
                  font-size: 12px;
                  font-weight: 600;
                  text-transform: uppercase;
                  letter-spacing: 0.05em;
                  color: #94a3b8;
                  margin-bottom: 16px;
                  text-align: left;
                }
                .shortcuts {
                  display: grid;
                  grid-template-columns: repeat(2, 1fr);
                  gap: 12px;
                  width: 100%;
                }
                .shortcut-card {
                  display: flex;
                  align-items: center;
                  gap: 12px;
                  padding: 14px 16px;
                  background: #f8fafc;
                  border: 1px solid #e2e8f0;
                  border-radius: 8px;
                  text-decoration: none;
                  color: #0f172a;
                  font-size: 13px;
                  font-weight: 500;
                  transition: background-color 0.15s ease, border-color 0.15s ease;
                  text-align: left;
                }
                .shortcut-card:hover {
                  background: #f1f5f9;
                  border-color: #cbd5e1;
                }
                .icon {
                  width: 24px;
                  height: 24px;
                  border-radius: 6px;
                  background: #e2e8f0;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  font-weight: 600;
                  font-size: 11px;
                  color: #475569;
                  flex-shrink: 0;
                }
                .domain {
                  font-size: 11px;
                  color: #64748b;
                  font-weight: 400;
                }
              </style>
            </head>
            <body>
              <div class="container">
                <h1 class="brand">Browser</h1>
                <p class="hint">Search or enter a website address above</p>
                <div class="section-title">Quick Sites</div>
                <div class="shortcuts">
                  <a href="https://example.com" class="shortcut-card">
                    <div class="icon">EX</div>
                    <div>
                      <div>Example Domain</div>
                      <div class="domain">example.com</div>
                    </div>
                  </a>
                  <a href="https://wikipedia.org" class="shortcut-card">
                    <div class="icon">W</div>
                    <div>
                      <div>Wikipedia</div>
                      <div class="domain">wikipedia.org</div>
                    </div>
                  </a>
                  <a href="https://github.com" class="shortcut-card">
                    <div class="icon">GH</div>
                    <div>
                      <div>GitHub</div>
                      <div class="domain">github.com</div>
                    </div>
                  </a>
                  <a href="https://google.com" class="shortcut-card">
                    <div class="icon">G</div>
                    <div>
                      <div>Google</div>
                      <div class="domain">google.com</div>
                    </div>
                  </a>
                </div>
              </div>
            </body>
          </html>
        `);
      }
    } catch (err) {
      this.setStatus('error');
      logger.error('Failed to initialize browser session', err, { sessionId: this.sessionId });
      throw err;
    }
  }

  private setupPageListeners(): void {
    if (!this.page) return;

    this.page.on('load', async () => {
      this.isLoading = false;
      await this.updatePageInfo();
    });

    this.page.on('domcontentloaded', async () => {
      await this.updatePageInfo();
    });

    this.page.on('framenavigated', async (frame) => {
      if (frame === this.page?.mainFrame()) {
        this.currentUrl = frame.url();
        await this.updatePageInfo();
      }
    });

    this.page.on('filechooser', async (fileChooser) => {
      logger.info('FileChooser requested by web page', {
        sessionId: this.sessionId,
        isMultiple: fileChooser.isMultiple(),
      });
      this.activeFileChooser = fileChooser;
      this.onFileChooserRequested?.(fileChooser.isMultiple());
    });

    this.page.on('dialog', async (dialog) => {
      logger.debug('Dismissing modal dialog', { type: dialog.type(), message: dialog.message() });
      await dialog.dismiss().catch(() => {});
    });

    this.page.on('crash', () => {
      logger.error('Page crashed', undefined, { sessionId: this.sessionId });
      this.setStatus('error');
      this.onError?.(new Error('Browser tab crashed'));
    });

    this.page.on('close', () => {
      if (!this.isDestroyed) {
        this.destroy('page_closed');
      }
    });
  }

  private async setupCDPScreencast(): Promise<void> {
    if (!this.context || !this.page) return;

    try {
      this.cdpSession = await this.context.newCDPSession(this.page);

      this.cdpSession.on('Page.screencastFrame', async (params) => {
        if (this.isDestroyed) return;

        // Acknowledge frame immediately to Chromium compositor
        if (params.sessionId !== undefined) {
          await this.cdpSession?.send('Page.screencastFrameAck', {
            sessionId: params.sessionId,
          }).catch(() => {});
        }

        this.frameCount++;
        const now = Date.now();
        if (now - this.lastFpsCalcTime >= 1000) {
          this.currentFps = this.frameCount;
          this.frameCount = 0;
          this.lastFpsCalcTime = now;
        }

        const framePayload: ScreenUpdatePayload = {
          data: params.data,
          format: 'jpeg',
          metadata: params.metadata,
          timestamp: now,
          fps: this.currentFps,
        };

        this.onFrame?.(framePayload);
      });

      await this.cdpSession.send('Page.startScreencast', {
        format: config.screencastFormat,
        quality: config.screencastQuality,
        maxWidth: this.viewport.width,
        maxHeight: this.viewport.height,
        everyNthFrame: config.screencastEveryNthFrame,
      });

      this.isScreencastActive = true;
    } catch (err) {
      logger.error('Failed to setup CDP screencast', err, { sessionId: this.sessionId });
    }
  }

  private async updatePageInfo(): Promise<void> {
    if (!this.page || this.isDestroyed) return;
    try {
      this.currentUrl = this.page.url();
      this.pageTitle = (await this.page.title()) || this.currentUrl;

      if (this.cdpSession) {
        try {
          const hist = (await this.cdpSession.send('Page.getNavigationHistory')) as {
            currentIndex: number;
            entries: Array<{ id: number; url: string }>;
          };
          if (hist && Array.isArray(hist.entries)) {
            this.canGoBackState = hist.currentIndex > 0;
            this.canGoForwardState = hist.currentIndex < hist.entries.length - 1;
          }
        } catch {
          // Fallback if CDP navigation history isn't available
        }
      }

      // Update bookmarks status, history, and lastUrl for persistent profile
      if (this.profileId && this.currentUrl && !this.currentUrl.startsWith('about:')) {
        this.isCurrentBookmarked = await profileStorage.isBookmarked(
          this.profileId,
          this.currentUrl
        );

        // Record history entry and save active tab restore URL
        await Promise.all([
          profileStorage
            .addHistoryEntry(this.profileId, {
              title: this.pageTitle,
              url: this.currentUrl,
            })
            .catch(() => {}),
          profileStorage
            .updateProfile(this.profileId, {
              lastUrl: this.currentUrl,
              lastUsedAt: Date.now(),
            })
            .catch(() => {}),
        ]);
      }

      this.onNavigationChanged?.(this.getNavigationState());
    } catch (err) {
      // Ignore if destroying
    }
  }

  public async toggleBookmark(customTitle?: string): Promise<boolean> {
    if (!this.profileId || !this.currentUrl || this.currentUrl.startsWith('about:')) {
      return false;
    }

    const isCurrentlyBookmarked = await profileStorage.isBookmarked(
      this.profileId,
      this.currentUrl
    );

    if (isCurrentlyBookmarked) {
      await profileStorage.deleteBookmark(this.profileId, this.currentUrl);
      this.isCurrentBookmarked = false;
    } else {
      await profileStorage.addBookmark(this.profileId, {
        title: customTitle || this.pageTitle || this.currentUrl,
        url: this.currentUrl,
      });
      this.isCurrentBookmarked = true;
    }

    const updatedBookmarks = await profileStorage.getBookmarks(this.profileId);
    this.onBookmarksUpdated?.(updatedBookmarks, this.isCurrentBookmarked);
    this.onNavigationChanged?.(this.getNavigationState());

    return this.isCurrentBookmarked;
  }

  public async navigate(inputUrl: string): Promise<void> {
    if (this.isDestroyed || !this.page) {
      throw new Error('Browser session is closed');
    }

    this.touch();
    const validation = validateTargetUrl(inputUrl, {
      allowPrivateNetworks: config.allowPrivateNetworks,
    });

    if (!validation.isValid || !validation.normalizedUrl) {
      const errorDetails = classifyNavigationError(
        validation.error || 'Invalid URL',
        inputUrl
      );
      this.isLoading = false;
      this.setStatus('active');
      await this.renderErrorPage(errorDetails);
      this.onNavigationChanged?.({
        ...this.getNavigationState(),
        error: errorDetails.message,
        errorDetails,
      });
      return;
    }

    const target = validation.normalizedUrl;
    logger.info('Navigating to URL', { sessionId: this.sessionId, target });

    this.currentUrl = target;
    this.isLoading = true;
    this.setStatus('navigating');
    this.onNavigationChanged?.(this.getNavigationState());

    try {
      await this.page.goto(target, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });
      this.setStatus('active');
    } catch (err) {
      this.isLoading = false;
      this.setStatus('active');
      const errorDetails = classifyNavigationError(err, target);
      logger.warn('Navigation error', {
        sessionId: this.sessionId,
        target,
        kind: errorDetails.kind,
        error: errorDetails.rawError,
      });

      await this.renderErrorPage(errorDetails);

      this.onNavigationChanged?.({
        ...this.getNavigationState(),
        error: errorDetails.message,
        errorDetails,
      });
    } finally {
      this.isLoading = false;
      await this.updatePageInfo();
    }
  }

  private async renderErrorPage(errorDetails: NavigationErrorDetails): Promise<void> {
    if (!this.page || this.isDestroyed) return;
    try {
      const { title, message, targetUrl, kind } = errorDetails;

      await this.page.setContent(`
        <!DOCTYPE html>
        <html lang="en">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>${title}</title>
            <style>
              * { box-sizing: border-box; margin: 0; padding: 0; }
              body {
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                background-color: #f8fafc;
                color: #0f172a;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                min-height: 100vh;
                padding: 24px;
                text-align: center;
              }
              .error-box {
                max-width: 440px;
                width: 100%;
                background: #ffffff;
                border: 1px solid #e2e8f0;
                border-radius: 6px;
                padding: 32px 24px;
              }
              h1 {
                font-size: 16px;
                font-weight: 600;
                color: #0f172a;
                margin-bottom: 8px;
                letter-spacing: -0.01em;
              }
              p {
                font-size: 13px;
                color: #64748b;
                line-height: 1.5;
                margin-bottom: 24px;
              }
              .url-hint {
                font-size: 11px;
                font-family: ui-monospace, monospace;
                color: #94a3b8;
                word-break: break-all;
                margin-top: -16px;
                margin-bottom: 20px;
              }
              .btn-group {
                display: flex;
                gap: 8px;
                justify-content: center;
              }
              button, a {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                font-size: 13px;
                font-weight: 500;
                padding: 7px 14px;
                border-radius: 4px;
                text-decoration: none;
                cursor: pointer;
                border: 1px solid transparent;
                font-family: inherit;
              }
              .btn-primary {
                background-color: #0f172a;
                color: #ffffff;
              }
              .btn-primary:hover {
                background-color: #1e293b;
              }
              .btn-secondary {
                background-color: #ffffff;
                color: #334155;
                border-color: #cbd5e1;
              }
              .btn-secondary:hover {
                background-color: #f1f5f9;
              }
            </style>
          </head>
          <body>
            <div class="error-box">
              <h1>${title}</h1>
              <p>${message}</p>
              ${targetUrl ? `<div class="url-hint">${targetUrl}</div>` : ''}
              <div class="btn-group">
                <button class="btn-primary" onclick="window.location.reload()">Try Again</button>
                ${targetUrl.startsWith('http') ? `<a class="btn-secondary" href="${targetUrl}" target="_blank" rel="noopener noreferrer">Open Directly</a>` : ''}
              </div>
            </div>
          </body>
        </html>
      `);
    } catch {
      // Ignored if session is being closed
    }
  }

  public async goBack(): Promise<void> {
    if (this.isDestroyed || !this.page) return;
    this.touch();
    try {
      this.isLoading = true;
      this.onNavigationChanged?.(this.getNavigationState());
      await this.page.goBack({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
    } finally {
      this.isLoading = false;
      await this.updatePageInfo();
    }
  }

  public async goForward(): Promise<void> {
    if (this.isDestroyed || !this.page) return;
    this.touch();
    try {
      this.isLoading = true;
      this.onNavigationChanged?.(this.getNavigationState());
      await this.page.goForward({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
    } finally {
      this.isLoading = false;
      await this.updatePageInfo();
    }
  }

  public async reload(ignoreCache = false): Promise<void> {
    if (this.isDestroyed || !this.page) return;
    this.touch();
    try {
      this.isLoading = true;
      this.onNavigationChanged?.(this.getNavigationState());
      await this.page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
    } finally {
      this.isLoading = false;
      await this.updatePageInfo();
    }
  }

  public async handleMouseEvent(event: MouseEventPayload): Promise<void> {
    if (this.isDestroyed || !this.page) return;
    this.touch();

    const { type, x, y, button = 'left', deltaX = 0, deltaY = 0, clickCount = 1 } = event;

    const clampedX = Math.max(0, Math.min(this.viewport.width, Math.round(x)));
    const clampedY = Math.max(0, Math.min(this.viewport.height, Math.round(y)));

    try {
      switch (type) {
        case 'mousemove':
          await this.page.mouse.move(clampedX, clampedY);
          break;
        case 'mousedown':
          await this.page.mouse.move(clampedX, clampedY);
          await this.page.mouse.down({ button });
          break;
        case 'mouseup':
          await this.page.mouse.move(clampedX, clampedY);
          await this.page.mouse.up({ button });
          break;
        case 'click':
          await this.page.mouse.click(clampedX, clampedY, { button, clickCount });
          break;
        case 'dblclick':
          await this.page.mouse.dblclick(clampedX, clampedY, { button });
          break;
        case 'wheel':
          await this.page.mouse.move(clampedX, clampedY);
          await this.page.mouse.wheel(deltaX, deltaY);
          break;
      }
    } catch (err) {
      logger.debug('Mouse event error', { sessionId: this.sessionId, type, error: String(err) });
    }
  }

  public async handleKeyboardEvent(event: KeyboardEventPayload): Promise<void> {
    if (this.isDestroyed || !this.page) return;
    this.touch();

    const { type, key, text } = event;

    try {
      switch (type) {
        case 'keydown':
          await this.page.keyboard.down(key);
          break;
        case 'keyup':
          await this.page.keyboard.up(key);
          break;
        case 'type':
          if (text) {
            await this.page.keyboard.insertText(text);
          }
          break;
      }
    } catch (err) {
      logger.debug('Keyboard event error', { sessionId: this.sessionId, type, key, error: String(err) });
    }
  }

  public async setViewport(newViewport: ViewportSize): Promise<void> {
    if (this.isDestroyed || !this.page) return;
    this.touch();

    const clampedWidth = Math.max(480, Math.min(1920, Math.round(newViewport.width)));
    const clampedHeight = Math.max(320, Math.min(1080, Math.round(newViewport.height)));
    this.viewport = { width: clampedWidth, height: clampedHeight };

    try {
      await this.page.setViewportSize(this.viewport);

      if (this.cdpSession && this.isScreencastActive) {
        await this.cdpSession.send('Page.stopScreencast').catch(() => {});
        await this.cdpSession.send('Page.startScreencast', {
          format: config.screencastFormat,
          quality: config.screencastQuality,
          maxWidth: this.viewport.width,
          maxHeight: this.viewport.height,
          everyNthFrame: config.screencastEveryNthFrame,
        });
      }
    } catch (err) {
      logger.error('Failed to set viewport', err, { sessionId: this.sessionId });
    }
  }

  public async captureFrameImmediate(): Promise<ScreenUpdatePayload | null> {
    if (this.isDestroyed || !this.page) return null;
    try {
      const buffer = await this.page.screenshot({
        type: 'jpeg',
        quality: config.screencastQuality,
      });
      return {
        data: buffer.toString('base64'),
        format: 'jpeg',
        timestamp: Date.now(),
        fps: this.currentFps,
      };
    } catch (err) {
      return null;
    }
  }

  public cancelFileChooser(): void {
    this.activeFileChooser = null;
  }

  public async handleFileUpload(
    files: Array<{ originalName: string; buffer: Buffer; mimeType?: string }>
  ): Promise<UploadedFileInfo[]> {
    if (this.isDestroyed || !this.page) {
      throw new Error('Browser session is not active');
    }
    this.touch();

    const savedFiles: Array<{ filePath: string; sanitizedName: string; size: number; mimeType: string }> = [];
    const uploadedInfos: UploadedFileInfo[] = [];

    try {
      // 1. Save and validate all files in isolated temporary session upload dir
      const uploadPromises = files.map(async (file) => {
        const result = await fileUploadManager.saveUploadedFile(
          this.sessionId,
          file.originalName,
          file.buffer,
          file.mimeType
        );
        const mime = file.mimeType || 'application/octet-stream';
        return {
          savedFile: { ...result, mimeType: mime },
          uploadedInfo: {
            name: file.originalName,
            size: result.size,
            mimeType: mime,
          },
        };
      });

      const results = await Promise.all(uploadPromises);

      for (const result of results) {
        savedFiles.push(result.savedFile);
        uploadedInfos.push(result.uploadedInfo);
      }

      const filePaths = savedFiles.map((f) => f.filePath);

      // 2. Inject into active FileChooser if triggered by page
      if (this.activeFileChooser) {
        logger.info('Resolving active fileChooser with uploaded files', {
          sessionId: this.sessionId,
          count: filePaths.length,
        });
        await this.activeFileChooser.setFiles(filePaths);
        this.activeFileChooser = null;
      } else {
        // 3. Fallback: try setting files on the first file input
        logger.info('Injecting uploaded files into page file input', {
          sessionId: this.sessionId,
          count: filePaths.length,
        });
        const hasFileInput = await this.page.$('input[type="file"]').catch(() => null);
        if (hasFileInput) {
          await hasFileInput.setInputFiles(filePaths);
        } else {
          logger.warn('No active filechooser or input[type="file"] found on page', {
            sessionId: this.sessionId,
          });
        }
      }

      // 4. Schedule automatic temporary file deletion after injection (5 seconds delay)
      setTimeout(async () => {
        for (const f of savedFiles) {
          await fileUploadManager.cleanupFile(f.filePath).catch(() => {});
        }
      }, 5000);

      return uploadedInfos;
    } catch (err) {
      // Clean up any files saved before error
      for (const f of savedFiles) {
        await fileUploadManager.cleanupFile(f.filePath).catch(() => {});
      }
      throw err;
    }
  }

  public async destroy(reason = 'session_terminated'): Promise<void> {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.setStatus('terminated');
    this.activeFileChooser = null;
    logger.info('Destroying browser session (profile state preserved)', {
      sessionId: this.sessionId,
      profileId: this.profileId,
      reason,
    });

    try {
      if (this.cdpSession) {
        await this.cdpSession.detach().catch(() => {});
        this.cdpSession = null;
      }

      if (this.page) {
        await this.page.close().catch(() => {});
        this.page = null;
      }

      if (this.context) {
        // Closing context commits all cookies/localStorage/IndexedDB to persistent userDataDir
        await this.context.close().catch(() => {});
        this.context = null;
      }

      if (this.browser) {
        await this.browser.close().catch(() => {});
        this.browser = null;
      }

      // Clean up any temporary session file uploads
      await fileUploadManager.cleanupSessionUploads(this.sessionId).catch(() => {});
    } catch (err) {
      logger.error('Error during browser cleanup', err, { sessionId: this.sessionId });
    } finally {
      this.onClosed?.();
    }
  }
}
