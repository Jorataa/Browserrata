import { IncomingMessage } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  BookmarksUpdatedMessage,
  ClientMessage,
  FileChooserRequestedMessage,
  HeartbeatAckMessage,
  NavigationChangedMessage,
  ScreenUpdateMessage,
  ServerMessage,
  SessionConnectedMessage,
  SessionCreatedMessage,
  SessionErrorMessage,
  SessionStatsMessage,
  SessionTerminatedMessage,
} from '@browserrata/shared';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { BrowserSession } from '../session/BrowserSession.js';
import { sessionManager } from '../session/SessionManager.js';
import { profileStorage } from '../storage/FileSystemProfileStorage.js';

interface ClientConnection {
  ws: WebSocket;
  sessionId?: string;
  isAlive: boolean;
  lastPing: number;
}

export class WebSocketHandler {
  private wss: WebSocketServer;
  private clients = new Map<WebSocket, ClientConnection>();
  private statsInterval: NodeJS.Timeout | null = null;

  constructor(wss: WebSocketServer) {
    this.wss = wss;
    this.setupWss();
    this.startHeartbeatCheck();
  }

  private setupWss(): void {
    this.wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      const clientIp = req.socket.remoteAddress;
      logger.info('WebSocket client connected', { clientIp });

      const clientConn: ClientConnection = {
        ws,
        isAlive: true,
        lastPing: Date.now(),
      };
      this.clients.set(ws, clientConn);

      const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
      const querySessionId = url.searchParams.get('sessionId');

      if (querySessionId) {
        this.attachToSession(ws, querySessionId).catch((err) => {
          this.sendError(ws, 'SESSION_NOT_FOUND', err.message);
        });
      }

      ws.on('message', (data: Buffer | string) => {
        this.handleMessage(ws, data);
      });

      ws.on('pong', () => {
        const client = this.clients.get(ws);
        if (client) client.isAlive = true;
      });

      ws.on('close', (code, reason) => {
        logger.info('WebSocket client disconnected', { code, reason: reason.toString() });
        this.handleClientDisconnect(ws);
      });

      ws.on('error', (err) => {
        logger.error('WebSocket client error', err);
      });
    });
  }

  private sendMessage(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(msg));
    } catch (err) {
      logger.error('Failed to send WebSocket message', err);
    }
  }

  private sendError(
    ws: WebSocket,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ): void {
    const errorMsg: SessionErrorMessage = {
      type: 'SESSION_ERROR',
      code,
      message,
      details,
    };
    this.sendMessage(ws, errorMsg);
  }

  private async handleMessage(ws: WebSocket, rawData: Buffer | string): Promise<void> {
    let message: ClientMessage;
    try {
      message = JSON.parse(rawData.toString()) as ClientMessage;
    } catch {
      this.sendError(ws, 'INVALID_JSON', 'Malformed JSON message payload');
      return;
    }

    const client = this.clients.get(ws);
    if (!client) return;

    try {
      switch (message.type) {
        case 'CREATE_SESSION': {
          const session = await sessionManager.createSession({
            url: message.url,
            viewport: message.viewport,
            profileId: message.profileId,
          });

          await this.attachToSession(ws, session.sessionId);

          const createdMsg: SessionCreatedMessage = {
            type: 'SESSION_CREATED',
            session: session.getSessionInfo(),
          };
          this.sendMessage(ws, createdMsg);
          break;
        }

        case 'CONNECT_SESSION': {
          await this.attachToSession(ws, message.sessionId);
          break;
        }

        case 'RESUME_PROFILE': {
          const session = await sessionManager.createSession({
            profileId: message.profileId,
            url: message.url,
            viewport: message.viewport,
          });

          await this.attachToSession(ws, session.sessionId);

          const createdMsg: SessionCreatedMessage = {
            type: 'SESSION_CREATED',
            session: session.getSessionInfo(),
          };
          this.sendMessage(ws, createdMsg);
          break;
        }

        case 'STOP_PROFILE': {
          await sessionManager.stopProfileSession(message.profileId, 'user_stopped_browser');
          break;
        }

        case 'NAVIGATE': {
          const session = this.getSessionForClient(ws);
          if (!session) {
            this.sendError(ws, 'NO_ACTIVE_SESSION', 'No active session attached to this connection');
            return;
          }
          await session.navigate(message.url);
          break;
        }

        case 'BACK': {
          const session = this.getSessionForClient(ws);
          if (session) await session.goBack();
          break;
        }

        case 'FORWARD': {
          const session = this.getSessionForClient(ws);
          if (session) await session.goForward();
          break;
        }

        case 'RELOAD': {
          const session = this.getSessionForClient(ws);
          if (session) await session.reload(message.ignoreCache);
          break;
        }

        case 'MOUSE_EVENT': {
          const session = this.getSessionForClient(ws);
          if (session) {
            await session.handleMouseEvent(message.event);
          }
          break;
        }

        case 'KEYBOARD_EVENT': {
          const session = this.getSessionForClient(ws);
          if (session) {
            await session.handleKeyboardEvent(message.event);
          }
          break;
        }

        case 'SET_VIEWPORT': {
          const session = this.getSessionForClient(ws);
          if (session) {
            await session.setViewport(message.viewport);
          }
          break;
        }

        case 'REQUEST_FRAME': {
          const session = this.getSessionForClient(ws);
          if (session) {
            const frame = await session.captureFrameImmediate();
            if (frame) {
              const frameMsg: ScreenUpdateMessage = {
                type: 'SCREEN_UPDATE',
                frame,
              };
              this.sendMessage(ws, frameMsg);
            }
          }
          break;
        }

        case 'TOGGLE_BOOKMARK': {
          const session = this.getSessionForClient(ws);
          if (session) {
            await session.toggleBookmark(message.title);
          }
          break;
        }

        case 'CANCEL_FILE_CHOOSER': {
          const session = this.getSessionForClient(ws);
          if (session) {
            session.cancelFileChooser();
          }
          break;
        }

        case 'END_SESSION': {
          const session = this.getSessionForClient(ws);
          if (session) {
            await sessionManager.terminateSession(session.sessionId, message.reason || 'user_ended');
          }
          break;
        }

        case 'HEARTBEAT': {
          const session = this.getSessionForClient(ws);
          if (session) {
            session.touch();
          }
          const ackMsg: HeartbeatAckMessage = {
            type: 'HEARTBEAT_ACK',
            timestamp: message.timestamp,
            serverTimestamp: Date.now(),
          };
          this.sendMessage(ws, ackMsg);
          break;
        }

        default:
          this.sendError(ws, 'UNKNOWN_MESSAGE_TYPE', `Unknown message type`);
      }
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : String(err);
      this.sendError(ws, 'COMMAND_FAILED', errMessage);
    }
  }

  private async attachToSession(ws: WebSocket, sessionId: string): Promise<void> {
    const session = sessionManager.getSession(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found or has expired`);
    }

    const client = this.clients.get(ws);
    if (client) {
      client.sessionId = sessionId;
    }

    session.setCallbacks({
      onFrame: (frame) => {
        const frameMsg: ScreenUpdateMessage = {
          type: 'SCREEN_UPDATE',
          frame,
        };
        this.sendMessage(ws, frameMsg);
      },
      onNavigationChanged: (navigation) => {
        const navMsg: NavigationChangedMessage = {
          type: 'NAVIGATION_CHANGED',
          navigation,
        };
        this.sendMessage(ws, navMsg);
      },
      onBookmarksUpdated: (bookmarks, isCurrentBookmarked) => {
        const bookmarksMsg: BookmarksUpdatedMessage = {
          type: 'BOOKMARKS_UPDATED',
          bookmarks,
          isCurrentBookmarked,
        };
        this.sendMessage(ws, bookmarksMsg);
      },
      onFileChooserRequested: (multiple) => {
        const fileChooserMsg: FileChooserRequestedMessage = {
          type: 'FILE_CHOOSER_REQUESTED',
          multiple,
        };
        this.sendMessage(ws, fileChooserMsg);
      },
      onStatusChanged: (status) => {
        const termMsg: SessionTerminatedMessage = {
          type: 'SESSION_TERMINATED',
          sessionId,
          reason: 'Session ended or timed out',
        };
        this.sendMessage(ws, termMsg);
      },
      onClosed: () => {
        const termMsg: SessionTerminatedMessage = {
          type: 'SESSION_TERMINATED',
          sessionId,
          reason: 'Session ended or timed out',
        };
        this.sendMessage(ws, termMsg);
      },
      onError: (err) => {
        this.sendError(ws, 'BROWSER_ERROR', err.message);
      },
    });

    let initialBookmarks = undefined;
    if (session.profileId) {
      initialBookmarks = await profileStorage.getBookmarks(session.profileId).catch(() => []);
    }

    // Send initial connection state
    const connectedMsg: SessionConnectedMessage = {
      type: 'SESSION_CONNECTED',
      session: session.getSessionInfo(),
      navigation: session.getNavigationState(),
      bookmarks: initialBookmarks,
    };
    this.sendMessage(ws, connectedMsg);

    // Send an immediate frame capture to hydrate the client right away
    const initialFrame = await session.captureFrameImmediate();
    if (initialFrame) {
      this.sendMessage(ws, {
        type: 'SCREEN_UPDATE',
        frame: initialFrame,
      });
    }
  }

  private getSessionForClient(ws: WebSocket): BrowserSession | undefined {
    const client = this.clients.get(ws);
    if (!client || !client.sessionId) return undefined;
    return sessionManager.getSession(client.sessionId);
  }

  private handleClientDisconnect(ws: WebSocket): void {
    const client = this.clients.get(ws);
    if (client && client.sessionId) {
      const session = sessionManager.getSession(client.sessionId);
      if (session) {
        logger.info('Client detached from session', { sessionId: client.sessionId });
      }
    }
    this.clients.delete(ws);
  }

  private startHeartbeatCheck(): void {
    this.statsInterval = setInterval(() => {
      const now = Date.now();
      for (const [ws, client] of this.clients.entries()) {
        if (!client.isAlive) {
          logger.warn('Client heartbeat timeout, terminating ws connection');
          ws.terminate();
          this.clients.delete(ws);
          continue;
        }

        client.isAlive = false;
        try {
          ws.ping();
        } catch {
          ws.terminate();
          this.clients.delete(ws);
        }

        if (client.sessionId) {
          const session = sessionManager.getSession(client.sessionId);
          if (session) {
            const statsMsg: SessionStatsMessage = {
              type: 'SESSION_STATS',
              activeSessions: sessionManager.getActiveSessionCount(),
              fps: 0,
              sessionRemainingMs: Math.max(0, session.expiresAt - now),
            };
            this.sendMessage(ws, statsMsg);
          }
        }
      }
    }, config.heartbeatIntervalMs);
  }

  public shutdown(): void {
    if (this.statsInterval) {
      clearInterval(this.statsInterval);
      this.statsInterval = null;
    }
    for (const [ws] of this.clients.entries()) {
      ws.close(1000, 'Server shutting down');
    }
    this.clients.clear();
  }
}
