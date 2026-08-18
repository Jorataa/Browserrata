'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  ClientMessage,
  DEFAULT_VIEWPORT,
  KeyboardEventPayload,
  MouseEventPayload,
  NavigationState,
  ServerMessage,
  SessionInfo,
  SessionStatus,
  ViewportSize,
} from '@browserrata/shared';
import { getDefaultWsUrl } from '../lib/wsUrl';

export interface RemoteBrowserState {
  status: SessionStatus | 'disconnected' | 'connecting';
  sessionInfo: SessionInfo | null;
  navigation: NavigationState;
  bookmarks: Bookmark[];
  fps: number;
  latencyMs: number;
  remainingMs: number;
  error: string | null;
  isConnected: boolean;
  isFileChooserOpen: boolean;
  isMultipleUploads: boolean;
}

export interface UseRemoteBrowserOptions {
  sessionId?: string;
  profileId?: string;
  initialUrl?: string;
  viewport?: ViewportSize;
  wsUrl?: string;
  autoConnect?: boolean;
}

export function useRemoteBrowser(options: UseRemoteBrowserOptions = {}) {
  const {
    sessionId: initialSessionId,
    profileId: initialProfileId,
    initialUrl = '',
    viewport: initialViewport = DEFAULT_VIEWPORT,
    wsUrl: explicitWsUrl,
    autoConnect = true,
  } = options;

  const resolvedWsUrl = explicitWsUrl || getDefaultWsUrl();

  const [state, setState] = useState<RemoteBrowserState>({
    status: 'connecting',
    sessionInfo: null,
    navigation: {
      url: initialUrl || 'about:blank',
      title: 'Connecting...',
      canGoBack: false,
      canGoForward: false,
      isLoading: true,
      isBookmarked: false,
    },
    bookmarks: [],
    fps: 0,
    latencyMs: 0,
    remainingMs: 0,
    error: null,
    isConnected: false,
    isFileChooserOpen: false,
    isMultipleUploads: false,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastMouseMoveRef = useRef<number>(0);
  const pendingMouseMoveRef = useRef<MouseEventPayload | null>(null);
  const pingTimestampRef = useRef<number>(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const imageBitmapRef = useRef<HTMLImageElement | null>(null);

  const sendMessage = useCallback((msg: ClientMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const renderFrameToCanvas = useCallback((base64Data: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    if (!imageBitmapRef.current) {
      imageBitmapRef.current = new Image();
    }

    const img = imageBitmapRef.current;
    img.onload = () => {
      if (canvas.width !== img.width || canvas.height !== img.height) {
        canvas.width = img.width;
        canvas.height = img.height;
      }
      ctx.drawImage(img, 0, 0);
    };
    img.src = `data:image/jpeg;base64,${base64Data}`;
  }, []);

  const connect = useCallback(
    (targetSessionId?: string, targetUrl?: string, targetProfileId?: string) => {
      if (wsRef.current) {
        wsRef.current.close();
      }

      setState((prev) => ({
        ...prev,
        status: 'connecting',
        error: null,
      }));

      try {
        const baseWs = resolvedWsUrl;
        const urlToUse = targetSessionId ? `${baseWs}?sessionId=${targetSessionId}` : baseWs;
        const ws = new WebSocket(urlToUse);
        wsRef.current = ws;

        ws.onopen = () => {
          setState((prev) => ({ ...prev, isConnected: true, status: 'ready' }));

          if (targetSessionId) {
            sendMessage({
              type: 'CONNECT_SESSION',
              sessionId: targetSessionId,
            });
          } else {
            sendMessage({
              type: 'CREATE_SESSION',
              url: targetUrl || initialUrl || undefined,
              viewport: initialViewport,
              profileId: targetProfileId || initialProfileId,
            });
          }

          if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
          heartbeatIntervalRef.current = setInterval(() => {
            pingTimestampRef.current = Date.now();
            sendMessage({
              type: 'HEARTBEAT',
              timestamp: pingTimestampRef.current,
            });
          }, 5000);
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data) as ServerMessage;

            switch (data.type) {
              case 'SESSION_CREATED':
              case 'SESSION_CONNECTED': {
                setState((prev) => ({
                  ...prev,
                  sessionInfo: data.session,
                  status: data.session.status,
                  navigation:
                    data.type === 'SESSION_CONNECTED' ? data.navigation : prev.navigation,
                  bookmarks:
                    data.type === 'SESSION_CONNECTED' && data.bookmarks
                      ? data.bookmarks
                      : prev.bookmarks,
                }));
                break;
              }

              case 'NAVIGATION_CHANGED': {
                setState((prev) => ({
                  ...prev,
                  navigation: data.navigation,
                  error: data.navigation.error || null,
                }));
                break;
              }

              case 'BOOKMARKS_UPDATED': {
                setState((prev) => ({
                  ...prev,
                  bookmarks: data.bookmarks,
                  navigation: {
                    ...prev.navigation,
                    isBookmarked: data.isCurrentBookmarked,
                  },
                }));
                break;
              }

              case 'FILE_CHOOSER_REQUESTED': {
                setState((prev) => ({
                  ...prev,
                  isFileChooserOpen: true,
                  isMultipleUploads: data.multiple,
                }));
                break;
              }

              case 'SCREEN_UPDATE': {
                renderFrameToCanvas(data.frame.data);
                if (data.frame.fps !== undefined) {
                  setState((prev) => ({ ...prev, fps: data.frame.fps || prev.fps }));
                }
                break;
              }

              case 'SESSION_STATS': {
                setState((prev) => ({
                  ...prev,
                  remainingMs: data.sessionRemainingMs,
                }));
                break;
              }

              case 'HEARTBEAT_ACK': {
                const now = Date.now();
                const rtt = Math.max(1, now - data.timestamp);
                setState((prev) => ({ ...prev, latencyMs: rtt }));
                break;
              }

              case 'SESSION_TERMINATED': {
                setState((prev) => ({
                  ...prev,
                  status: 'terminated',
                  error: data.reason || 'Session ended',
                }));
                break;
              }

              case 'SESSION_ERROR': {
                setState((prev) => ({
                  ...prev,
                  error: `${data.code}: ${data.message}`,
                }));
                break;
              }
            }
          } catch (err) {
            console.error('Error handling WebSocket message', err);
          }
        };

        ws.onclose = () => {
          if (heartbeatIntervalRef.current) {
            clearInterval(heartbeatIntervalRef.current);
            heartbeatIntervalRef.current = null;
          }
          setState((prev) => ({
            ...prev,
            isConnected: false,
            status: prev.status === 'terminated' ? 'terminated' : 'disconnected',
          }));
        };

        ws.onerror = () => {
          setState((prev) => ({
            ...prev,
            error: 'WebSocket connection failed. Is the server running?',
          }));
        };
      } catch (err) {
        setState((prev) => ({
          ...prev,
          error: String(err),
        }));
      }
    },
    [resolvedWsUrl, initialUrl, initialViewport, initialProfileId, sendMessage, renderFrameToCanvas]
  );

  const sendMouseEvent = useCallback(
    (event: MouseEventPayload) => {
      const now = Date.now();

      if (event.type === 'mousemove') {
        pendingMouseMoveRef.current = event;
        if (now - lastMouseMoveRef.current > 16) {
          lastMouseMoveRef.current = now;
          sendMessage({
            type: 'MOUSE_EVENT',
            event,
          });
          pendingMouseMoveRef.current = null;
        }
      } else {
        sendMessage({
          type: 'MOUSE_EVENT',
          event,
        });
      }
    },
    [sendMessage]
  );

  const sendKeyboardEvent = useCallback(
    (event: KeyboardEventPayload) => {
      sendMessage({
        type: 'KEYBOARD_EVENT',
        event,
      });
    },
    [sendMessage]
  );

  const navigate = useCallback(
    (url: string) => {
      sendMessage({
        type: 'NAVIGATE',
        url,
      });
    },
    [sendMessage]
  );

  const goBack = useCallback(() => {
    sendMessage({ type: 'BACK' });
  }, [sendMessage]);

  const goForward = useCallback(() => {
    sendMessage({ type: 'FORWARD' });
  }, [sendMessage]);

  const reload = useCallback(
    (ignoreCache = false) => {
      sendMessage({ type: 'RELOAD', ignoreCache });
    },
    [sendMessage]
  );

  const toggleBookmark = useCallback(
    (customTitle?: string) => {
      sendMessage({
        type: 'TOGGLE_BOOKMARK',
        title: customTitle,
      });
    },
    [sendMessage]
  );

  const openUploadModal = useCallback((multiple = false) => {
    setState((prev) => ({
      ...prev,
      isFileChooserOpen: true,
      isMultipleUploads: multiple,
    }));
  }, []);

  const closeUploadModal = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isFileChooserOpen: false,
    }));
    sendMessage({ type: 'CANCEL_FILE_CHOOSER' });
  }, [sendMessage]);

  const setViewport = useCallback(
    (viewport: ViewportSize) => {
      sendMessage({ type: 'SET_VIEWPORT', viewport });
    },
    [sendMessage]
  );

  const endSession = useCallback(
    (reason = 'user_requested') => {
      sendMessage({ type: 'END_SESSION', reason });
    },
    [sendMessage]
  );

  const stopBrowser = useCallback(
    (profileId?: string) => {
      const targetProfileId = profileId || state.sessionInfo?.profileId || initialProfileId;
      if (targetProfileId) {
        sendMessage({ type: 'STOP_PROFILE', profileId: targetProfileId });
      } else {
        sendMessage({ type: 'END_SESSION', reason: 'user_stopped_browser' });
      }
    },
    [sendMessage, state.sessionInfo?.profileId, initialProfileId]
  );

  const resumeBrowser = useCallback(
    (profileId?: string, url?: string) => {
      const targetProfileId = profileId || state.sessionInfo?.profileId || initialProfileId;
      if (targetProfileId) {
        sendMessage({
          type: 'RESUME_PROFILE',
          profileId: targetProfileId,
          url,
          viewport: initialViewport,
        });
      }
    },
    [sendMessage, state.sessionInfo?.profileId, initialProfileId, initialViewport]
  );

  const requestFrame = useCallback(() => {
    sendMessage({ type: 'REQUEST_FRAME' });
  }, [sendMessage]);

  useEffect(() => {
    if (autoConnect) {
      connect(initialSessionId, initialUrl, initialProfileId);
    }

    return () => {
      if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [autoConnect, connect, initialSessionId, initialUrl, initialProfileId]);

  return {
    ...state,
    canvasRef,
    connect,
    navigate,
    goBack,
    goForward,
    reload,
    toggleBookmark,
    openUploadModal,
    closeUploadModal,
    setViewport,
    endSession,
    stopBrowser,
    resumeBrowser,
    requestFrame,
    sendMouseEvent,
    sendKeyboardEvent,
  };
}
