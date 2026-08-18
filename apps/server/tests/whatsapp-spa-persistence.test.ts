import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs/promises';
import { SessionManager } from '../src/session/SessionManager.js';
import { profileStorage } from '../src/storage/FileSystemProfileStorage.js';

describe('WhatsApp Web & Modern SPA Deep Persistence Lifecycle (IndexedDB, LocalStorage, Cookies)', () => {
  let sessionManager: SessionManager;
  let testProfileAId: string;
  let testProfileBId: string;

  before(async () => {
    sessionManager = new SessionManager();
    await sessionManager.initialize();

    const profileA = await profileStorage.createProfile('WhatsApp Profile A', '#25d366');
    const profileB = await profileStorage.createProfile('Isolated Profile B', '#3b82f6');
    testProfileAId = profileA.id;
    testProfileBId = profileB.id;
  });

  after(async () => {
    await sessionManager.shutdown();
    await profileStorage.deleteProfile(testProfileAId);
    await profileStorage.deleteProfile(testProfileBId);
  });

  it('should persist complex IndexedDB databases, session tokens, and localStorage across full Chromium shutdown', async () => {
    // 1. Launch Session 1 with Profile A
    const session1 = await sessionManager.createSession({
      profileId: testProfileAId,
      url: 'https://example.com',
    });

    assert.ok(session1.sessionId);
    assert.strictEqual(session1.profileId, testProfileAId);
    assert.strictEqual(sessionManager.isProfileActive(testProfileAId), true);

    // Wait for page to be ready
    await new Promise((r) => setTimeout(r, 2000));
    const page1 = (session1 as any).page;
    assert.ok(page1);

    // 2. Simulate modern web application (e.g. WhatsApp Web / Slack) writing:
    // - Cookies
    // - LocalStorage session keys
    // - IndexedDB database with object stores (chats, auth tokens, device keys)
    await page1.evaluate(async () => {
      // Set persistent cookies
      document.cookie = 'wa_web_auth_token=AUTH_SEC_99283471; path=/; max-age=864000; SameSite=Lax';
      document.cookie = 'wa_web_device_id=DEV_CHROMIUM_LINUX_X64; path=/; max-age=864000';

      // Set localStorage
      localStorage.setItem('wa_user_jid', 'user_1234567890@s.whatsapp.net');
      localStorage.setItem('wa_theme_preference', 'dark');
      localStorage.setItem('wa_last_active_ts', String(Date.now()));

      // Create and populate IndexedDB database (mimicking WhatsApp IndexedDB schema)
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('waw_state_db', 1);
        req.onupgradeneeded = (e: any) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('session_keys')) {
            db.createObjectStore('session_keys', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('chat_messages')) {
            db.createObjectStore('chat_messages', { keyPath: 'msgId' });
          }
        };
        req.onsuccess = (e: any) => {
          const db = e.target.result;
          const tx = db.transaction(['session_keys', 'chat_messages'], 'readwrite');
          const keysStore = tx.objectStore('session_keys');
          const chatsStore = tx.objectStore('chat_messages');

          keysStore.put({
            id: 'client_identity_key',
            publicKey: 'PUB_KEY_HEX_999888777',
            registrationId: 44819,
          });

          chatsStore.put({
            msgId: 'msg_001',
            sender: '+123456789',
            body: 'Hello from persistent cloud browser!',
            timestamp: 1723899000,
          });

          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      });
    });

    // Verify written data inside session 1
    const storedInSession1 = await page1.evaluate(async () => {
      const dbData: any = await new Promise((resolve) => {
        const req = indexedDB.open('waw_state_db', 1);
        req.onsuccess = (e: any) => {
          const db = e.target.result;
          const tx = db.transaction(['session_keys', 'chat_messages'], 'readonly');
          const keyReq = tx.objectStore('session_keys').get('client_identity_key');
          const chatReq = tx.objectStore('chat_messages').get('msg_001');
          tx.oncomplete = () => {
            db.close();
            resolve({
              key: keyReq.result,
              chat: chatReq.result,
            });
          };
        };
      });

      return {
        cookie: document.cookie,
        userJid: localStorage.getItem('wa_user_jid'),
        theme: localStorage.getItem('wa_theme_preference'),
        db: dbData,
      };
    });

    assert.match(storedInSession1.cookie, /wa_web_auth_token=AUTH_SEC_99283471/);
    assert.strictEqual(storedInSession1.userJid, 'user_1234567890@s.whatsapp.net');
    assert.strictEqual(storedInSession1.db.key.registrationId, 44819);
    assert.strictEqual(storedInSession1.db.chat.body, 'Hello from persistent cloud browser!');

    // 3. STOP CHROMIUM SESSION (simulating user closing browser or tab)
    await sessionManager.stopProfileSession(testProfileAId, 'test_user_stopped_browser');
    assert.strictEqual(sessionManager.isProfileActive(testProfileAId), false);

    // 4. Verify that profile directory on disk still exists and is not empty
    const profileDataDir = profileStorage.getProfileDataDir(testProfileAId);
    const files = await fs.readdir(profileDataDir);
    assert.ok(files.length > 0, 'Profile userDataDir must persist on disk after Chromium stop');

    // 5. RESUME / LAUNCH SAME PROFILE AGAIN in a brand new Chromium process
    const session2 = await sessionManager.createSession({
      profileId: testProfileAId,
      url: 'https://example.com',
    });

    assert.ok(session2.sessionId);
    assert.notStrictEqual(session2.sessionId, session1.sessionId);
    assert.strictEqual(session2.profileId, testProfileAId);
    assert.strictEqual(sessionManager.isProfileActive(testProfileAId), true);

    await new Promise((r) => setTimeout(r, 2000));
    const page2 = (session2 as any).page;
    assert.ok(page2);

    // 6. VERIFY ALL COOKIES, LOCALSTORAGE, AND INDEXEDDB DATA SURVIVED!
    const restoredInSession2 = await page2.evaluate(async () => {
      const dbData: any = await new Promise((resolve) => {
        const req = indexedDB.open('waw_state_db', 1);
        req.onsuccess = (e: any) => {
          const db = e.target.result;
          const tx = db.transaction(['session_keys', 'chat_messages'], 'readonly');
          const keyReq = tx.objectStore('session_keys').get('client_identity_key');
          const chatReq = tx.objectStore('chat_messages').get('msg_001');
          tx.oncomplete = () => {
            db.close();
            resolve({
              key: keyReq.result,
              chat: chatReq.result,
            });
          };
        };
      });

      return {
        cookie: document.cookie,
        userJid: localStorage.getItem('wa_user_jid'),
        theme: localStorage.getItem('wa_theme_preference'),
        db: dbData,
      };
    });

    assert.match(
      restoredInSession2.cookie,
      /wa_web_auth_token=AUTH_SEC_99283471/,
      'Authentication cookies must survive browser stops and restarts'
    );
    assert.strictEqual(
      restoredInSession2.userJid,
      'user_1234567890@s.whatsapp.net',
      'LocalStorage state must survive browser stops and restarts'
    );
    assert.strictEqual(
      restoredInSession2.db.key.registrationId,
      44819,
      'IndexedDB keys must survive browser stops and restarts'
    );
    assert.strictEqual(
      restoredInSession2.db.chat.body,
      'Hello from persistent cloud browser!',
      'IndexedDB chat messages must survive browser stops and restarts'
    );

    // 7. Verify Profile Isolation: Launch Profile B and ensure Profile A data is NOT leaked
    const sessionB = await sessionManager.createSession({
      profileId: testProfileBId,
      url: 'https://example.com',
    });

    await new Promise((r) => setTimeout(r, 2000));
    const pageB = (sessionB as any).page;

    const dataInProfileB = await pageB.evaluate(async () => {
      return {
        cookie: document.cookie,
        userJid: localStorage.getItem('wa_user_jid'),
      };
    });

    assert.strictEqual(
      dataInProfileB.userJid,
      null,
      'Profile B must not have access to Profile A localStorage'
    );
    assert.strictEqual(
      dataInProfileB.cookie.includes('wa_web_auth_token'),
      false,
      'Profile B must not have access to Profile A cookies'
    );

    // Clean up active sessions
    await sessionManager.terminateSession(session2.sessionId);
    await sessionManager.terminateSession(sessionB.sessionId);
  });
});
