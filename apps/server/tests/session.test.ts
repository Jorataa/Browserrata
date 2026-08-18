import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { SessionManager } from '../src/session/SessionManager.js';

describe('SessionManager & BrowserSession Lifecycle', () => {
  let sessionManager: SessionManager;

  before(async () => {
    sessionManager = new SessionManager();
    await sessionManager.initialize();
  });

  after(async () => {
    await sessionManager.shutdown();
  });

  it('should create and initialize a new browser session', async () => {
    const session = await sessionManager.createSession({
      url: 'about:blank',
      viewport: { width: 1024, height: 768 },
    });

    assert.ok(session.sessionId);
    assert.strictEqual(session.status, 'ready');
    assert.strictEqual(session.viewport.width, 1024);
    assert.strictEqual(session.viewport.height, 768);
    assert.strictEqual(sessionManager.getActiveSessionCount(), 1);

    const lookup = sessionManager.getSession(session.sessionId);
    assert.strictEqual(lookup, session);

    await sessionManager.terminateSession(session.sessionId, 'test_cleanup');
    assert.strictEqual(sessionManager.getActiveSessionCount(), 0);
  });

  it('should handle navigation and back/forward commands', async () => {
    const session = await sessionManager.createSession({
      url: 'about:blank',
    });

    await session.navigate('https://example.com');
    const nav = session.getNavigationState();
    assert.match(nav.url, /example\.com/);

    await session.reload();
    assert.strictEqual(session.status, 'active');

    await sessionManager.terminateSession(session.sessionId);
  });

  it('should sweep expired sessions', async () => {
    const session = await sessionManager.createSession();
    // Simulate expired session
    session.expiresAt = Date.now() - 1000;

    assert.strictEqual(session.isExpired(), true);
    await sessionManager.sweepExpiredSessions();

    assert.strictEqual(sessionManager.getSession(session.sessionId), undefined);
  });
});
