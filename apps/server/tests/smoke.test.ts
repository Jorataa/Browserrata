import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'http';
import { WebSocket } from 'ws';
import { createServer } from '../src/server.js';
import { sessionManager } from '../src/session/SessionManager.js';
import { ServerMessage } from '@browserrata/shared';

describe('End-to-End WebSocket & Remote Browser Smoke Test', () => {
  let server: http.Server;
  let wsHandler: any;
  const PORT = 3098;

  before(async () => {
    await sessionManager.initialize();
    const created = await createServer();
    server = created.server;
    wsHandler = created.wsHandler;

    await new Promise<void>((resolve) => {
      server.listen(PORT, '127.0.0.1', () => resolve());
    });
  });

  after(async () => {
    wsHandler?.shutdown();
    await sessionManager.shutdown();
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it('should complete full lifecycle: Launch -> Stream -> Navigate -> Interact -> Terminate', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);

    await new Promise<void>((resolve, reject) => {
      ws.on('open', () => resolve());
      ws.on('error', reject);
    });

    let sessionId: string | null = null;
    let frameReceived = false;
    let isTerminated = false;

    const messagePromise = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        if (isTerminated) resolve();
        else reject(new Error('E2E test timed out waiting for events'));
      }, 15000);

      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as ServerMessage;

        if (msg.type === 'SESSION_CREATED') {
          sessionId = msg.session.sessionId;
          assert.ok(sessionId, 'Session ID should be created');
        }

        if (msg.type === 'SCREEN_UPDATE') {
          assert.ok(msg.frame.data.length > 50, 'Frame payload should contain image data');
          frameReceived = true;
        }

        if (msg.type === 'SESSION_TERMINATED') {
          isTerminated = true;
          clearTimeout(timeout);
          resolve();
        }
      });
    });

    // 1. Send CREATE_SESSION
    ws.send(
      JSON.stringify({
        type: 'CREATE_SESSION',
        url: 'https://example.com',
        viewport: { width: 1024, height: 768 },
      })
    );

    // Wait for session creation and initial frame (up to 5s)
    for (let i = 0; i < 50; i++) {
      if (sessionId && frameReceived) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(sessionId, 'Session should be created');
    assert.ok(frameReceived, 'At least one screencast frame should be received');

    // 2. Dispatch Mouse Move & Click
    ws.send(
      JSON.stringify({
        type: 'MOUSE_EVENT',
        event: {
          type: 'mousemove',
          x: 200,
          y: 200,
        },
      })
    );

    ws.send(
      JSON.stringify({
        type: 'MOUSE_EVENT',
        event: {
          type: 'click',
          x: 200,
          y: 200,
          button: 'left',
        },
      })
    );

    // 3. Dispatch Keyboard Event
    ws.send(
      JSON.stringify({
        type: 'KEYBOARD_EVENT',
        event: {
          type: 'keydown',
          key: 'Tab',
        },
      })
    );

    // 4. Send END_SESSION
    ws.send(
      JSON.stringify({
        type: 'END_SESSION',
        reason: 'smoke_test_complete',
      })
    );

    await messagePromise;
    assert.strictEqual(isTerminated, true, 'Session should be terminated cleanly');
    ws.close();
  });
});
