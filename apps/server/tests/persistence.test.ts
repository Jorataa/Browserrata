import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { SessionManager } from '../src/session/SessionManager.js';
import { profileStorage } from '../src/storage/FileSystemProfileStorage.js';

describe('Persistent Browser Profile State Lifecycle', () => {
  let sessionManager: SessionManager;
  let testProfileId: string;

  before(async () => {
    sessionManager = new SessionManager();
    await sessionManager.initialize();

    const profile = await profileStorage.createProfile('Persistence Test Profile', '#3b82f6');
    testProfileId = profile.id;
  });

  after(async () => {
    await sessionManager.shutdown();
    await profileStorage.deleteProfile(testProfileId);
  });

  it('should persist cookies and localStorage across browser session restarts', async () => {
    // 1. Launch first session with test profile
    const session1 = await sessionManager.createSession({
      profileId: testProfileId,
      url: 'https://example.com',
    });

    assert.ok(session1.sessionId);
    assert.strictEqual(session1.profileId, testProfileId);

    // Wait for page to load
    await new Promise((r) => setTimeout(r, 2000));

    // Access page through internal reference for verification
    const page1 = (session1 as any).page;
    assert.ok(page1);

    // Set cookie and localStorage
    await page1.evaluate(() => {
      document.cookie = 'browserrata_session=user_active_token_999; path=/; max-age=3600';
      localStorage.setItem('browserrata_theme', 'night_owl');
      localStorage.setItem('browserrata_counter', '42');
    });

    // Verify written values in session 1
    const storedInSession1 = await page1.evaluate(() => ({
      cookie: document.cookie,
      theme: localStorage.getItem('browserrata_theme'),
      counter: localStorage.getItem('browserrata_counter'),
    }));

    assert.match(storedInSession1.cookie, /user_active_token_999/);
    assert.strictEqual(storedInSession1.theme, 'night_owl');
    assert.strictEqual(storedInSession1.counter, '42');

    // 2. Terminate session 1 (flushing context to disk)
    await sessionManager.terminateSession(session1.sessionId, 'restart_test');
    assert.strictEqual(sessionManager.getActiveSessionCount(), 0);

    // Wait 1s for file flushes
    await new Promise((r) => setTimeout(r, 1000));

    // 3. Launch second session with the SAME test profile
    const session2 = await sessionManager.createSession({
      profileId: testProfileId,
      url: 'https://example.com',
    });

    assert.ok(session2.sessionId);
    assert.notStrictEqual(session2.sessionId, session1.sessionId);
    assert.strictEqual(session2.profileId, testProfileId);

    // Wait for page to load
    await new Promise((r) => setTimeout(r, 2000));
    const page2 = (session2 as any).page;
    assert.ok(page2);

    // 4. Verify cookie and localStorage survived!
    const restoredInSession2 = await page2.evaluate(() => ({
      cookie: document.cookie,
      theme: localStorage.getItem('browserrata_theme'),
      counter: localStorage.getItem('browserrata_counter'),
    }));

    assert.match(
      restoredInSession2.cookie,
      /user_active_token_999/,
      'Cookies must survive session restart'
    );
    assert.strictEqual(
      restoredInSession2.theme,
      'night_owl',
      'localStorage must survive session restart'
    );
    assert.strictEqual(
      restoredInSession2.counter,
      '42',
      'localStorage data must survive session restart'
    );

    // Clean up session 2
    await sessionManager.terminateSession(session2.sessionId);
  });
});
