import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { chromium, Browser, Page } from 'playwright';
import http from 'http';
import { createServer } from '../src/server.js';
import { sessionManager } from '../src/session/SessionManager.js';

describe('Frontend & Backend Integrated Browser Test', () => {
  let server: http.Server;
  let wsHandler: any;
  let testBrowser: Browser;
  const SERVER_PORT = 3095;

  before(async () => {
    // 1. Initialize backend session manager
    await sessionManager.initialize();

    // 2. Start backend server on port 3001
    const created = await createServer();
    server = created.server;
    wsHandler = created.wsHandler;

    await new Promise<void>((resolve) => {
      server.listen(SERVER_PORT, '0.0.0.0', () => resolve());
    });

    // 3. Launch local Playwright test browser to simulate user visit
    testBrowser = await chromium.launch({ headless: true });
  });

  after(async () => {
    if (testBrowser) await testBrowser.close();
    wsHandler?.shutdown();
    await sessionManager.shutdown();
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it('should verify REST health check', async () => {
    const res = await fetch(`http://127.0.0.1:${SERVER_PORT}/health`);
    assert.strictEqual(res.status, 200);
    const data = (await res.json()) as any;
    assert.strictEqual(data.status, 'ok');
    assert.strictEqual(data.activeSessions, 0);
  });

  it('should verify REST API session creation and deletion', async () => {
    const createRes = await fetch(`http://127.0.0.1:${SERVER_PORT}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com' }),
    });

    assert.strictEqual(createRes.status, 201);
    const createData = (await createRes.json()) as any;
    assert.ok(createData.session.sessionId);
    assert.strictEqual(sessionManager.getActiveSessionCount(), 1);

    // Delete session
    const delRes = await fetch(
      `http://127.0.0.1:${SERVER_PORT}/api/sessions/${createData.session.sessionId}`,
      {
        method: 'DELETE',
      }
    );
    assert.strictEqual(delRes.status, 200);
    assert.strictEqual(sessionManager.getActiveSessionCount(), 0);
  });
});
