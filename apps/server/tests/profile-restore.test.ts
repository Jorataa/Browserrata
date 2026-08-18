import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { profileStorage } from '../src/storage/FileSystemProfileStorage.js';
import { BrowserSession } from '../src/session/BrowserSession.js';

describe('Profile State & Tab Restoration (Bug #2 Fix)', () => {
  const createdProfileIds: string[] = [];

  before(async () => {
    await profileStorage.initialize();
  });

  after(async () => {
    for (const id of createdProfileIds) {
      await profileStorage.deleteProfile(id).catch(() => {});
    }
  });

  it('should track and update lastUrl on profile metadata', async () => {
    const profile = await profileStorage.createProfile('Restoration Tester', '#10b981');
    createdProfileIds.push(profile.id);

    assert.strictEqual(profile.lastUrl, undefined);

    const updated = await profileStorage.updateProfile(profile.id, {
      lastUrl: 'https://en.wikipedia.org/wiki/Chromium_(web_browser)',
    });

    assert(updated);
    assert.strictEqual(updated.lastUrl, 'https://en.wikipedia.org/wiki/Chromium_(web_browser)');

    const fetched = await profileStorage.getProfile(profile.id);
    assert(fetched);
    assert.strictEqual(fetched.lastUrl, 'https://en.wikipedia.org/wiki/Chromium_(web_browser)');
  });

  it('should restore profile lastUrl when launched without explicit URL instead of hardcoded default', async () => {
    const profile = await profileStorage.createProfile('Returning User', '#6366f1');
    createdProfileIds.push(profile.id);
    const targetUrl = 'https://example.com/';

    await profileStorage.updateProfile(profile.id, { lastUrl: targetUrl });

    // Launch session with profileId and no initialUrl (or about:blank)
    const session = new BrowserSession({
      sessionId: 'session_restore_test_1',
      profileId: profile.id,
      viewport: { width: 800, height: 600 },
    });

    await session.initialize();

    // Verify session currentUrl is restored to profile's targetUrl
    const sessionInfo = session.getSessionInfo();
    assert.strictEqual(
      sessionInfo.url,
      targetUrl,
      `Expected session to restore profile URL ${targetUrl}, got ${sessionInfo.url}`
    );

    await session.destroy();
  });

  it('should default to clean New Tab state when profile has no prior lastUrl', async () => {
    const profile = await profileStorage.createProfile('Fresh Profile', '#f59e0b');
    createdProfileIds.push(profile.id);

    const session = new BrowserSession({
      sessionId: 'session_fresh_profile',
      profileId: profile.id,
      viewport: { width: 800, height: 600 },
    });

    await session.initialize();

    const sessionInfo = session.getSessionInfo();
    assert.strictEqual(sessionInfo.url, 'about:blank');

    await session.destroy();
  });
});
