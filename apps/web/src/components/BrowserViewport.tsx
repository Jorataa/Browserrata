'use client';

import React, { useCallback, useRef, useState } from 'react';
import {
  KeyboardEventPayload,
  MouseButton,
  MouseEventPayload,
  NavigationState,
  SessionInfo,
  SessionStatus,
  ViewportSize,
} from '@browserrata/shared';
import {
  Server,
  RefreshCw,
  ExternalLink,
  Settings,
  AlertTriangle,
  ArrowLeft,
  Terminal,
} from 'lucide-react';
import { getDefaultWsUrl, getApiBaseUrl } from '../lib/wsUrl';

interface BrowserViewportProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  sessionInfo: SessionInfo | null;
  navigation?: NavigationState;
  status: SessionStatus | 'disconnected' | 'connecting';
  error: string | null;
  viewport: ViewportSize;
  onMouseEvent: (event: MouseEventPayload) => void;
  onKeyboardEvent: (event: KeyboardEventPayload) => void;
  onReconnect: () => void;
  onNavigate?: (url: string) => void;
  onOpenSettings?: () => void;
  onExit?: () => void;
}

export function BrowserViewport({
  canvasRef,
  sessionInfo,
  navigation,
  status,
  error,
  viewport,
  onMouseEvent,
  onKeyboardEvent,
  onReconnect,
  onNavigate,
  onOpenSettings,
  onExit,
}: BrowserViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const getCanvasCoords = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      const rect = canvas.getBoundingClientRect();
      const scaleX = viewport.width / rect.width;
      const scaleY = viewport.height / rect.height;

      const x = Math.max(0, Math.min(viewport.width, (e.clientX - rect.left) * scaleX));
      const y = Math.max(0, Math.min(viewport.height, (e.clientY - rect.top) * scaleY));

      return { x, y };
    },
    [canvasRef, viewport]
  );

  const getMouseButton = (buttonNumber: number): MouseButton => {
    switch (buttonNumber) {
      case 1:
        return 'middle';
      case 2:
        return 'right';
      case 0:
      default:
        return 'left';
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);
    if (!coords) return;

    onMouseEvent({
      type: 'mousemove',
      x: coords.x,
      y: coords.y,
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    containerRef.current?.focus();

    const coords = getCanvasCoords(e);
    if (!coords) return;

    onMouseEvent({
      type: 'mousedown',
      x: coords.x,
      y: coords.y,
      button: getMouseButton(e.button),
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);
    if (!coords) return;

    onMouseEvent({
      type: 'mouseup',
      x: coords.x,
      y: coords.y,
      button: getMouseButton(e.button),
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);
    if (!coords) return;

    onMouseEvent({
      type: 'click',
      x: coords.x,
      y: coords.y,
      button: getMouseButton(e.button),
      clickCount: e.detail,
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);
    if (!coords) return;

    onMouseEvent({
      type: 'dblclick',
      x: coords.x,
      y: coords.y,
      button: getMouseButton(e.button),
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const coords = getCanvasCoords(e);
    if (!coords) return;

    onMouseEvent({
      type: 'wheel',
      x: coords.x,
      y: coords.y,
      deltaX: e.deltaX,
      deltaY: e.deltaY,
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const coords = getCanvasCoords(e);
    if (!coords) return;

    onMouseEvent({
      type: 'click',
      x: coords.x,
      y: coords.y,
      button: 'right',
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'Backspace'].includes(e.code)) {
      e.preventDefault();
    }

    onKeyboardEvent({
      type: 'keydown',
      key: e.key,
      code: e.code,
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyboardEvent({
      type: 'keyup',
      key: e.key,
      code: e.code,
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
  };

  const isDisconnected = status === 'disconnected' || status === 'terminated';
  const isServerOffline = isDisconnected && error && (error.toLowerCase().includes('websocket') || error.toLowerCase().includes('connection failed') || error.toLowerCase().includes('reach'));
  const currentTargetUrl = navigation?.url && navigation.url !== 'about:blank' ? navigation.url : '';

  return (
    <main
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      className="relative flex-1 flex items-center justify-center bg-background overflow-hidden outline-none cursor-default select-none p-0"
    >
      {/* Main Streaming Canvas */}
      <canvas
        ref={canvasRef}
        width={viewport.width}
        height={viewport.height}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
        className="browser-viewport max-w-full max-h-full object-contain bg-white shadow-sm"
        style={{
          aspectRatio: `${viewport.width} / ${viewport.height}`,
        }}
      />

      {/* Disconnected / Server Unreachable Overlay Screen */}
      {isDisconnected && (
        <div className="absolute inset-0 bg-background/95 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-20 overflow-y-auto">
          <div className="max-w-md w-full bg-white border border-border rounded-xl shadow-lg p-6 space-y-4 text-left">
            {/* Title & Icon */}
            <div className="flex items-start space-x-3">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${isServerOffline ? 'bg-amber-50 text-amber-600 border border-amber-200' : 'bg-red-50 text-red-600 border border-red-200'}`}>
                {isServerOffline ? (
                  <Server className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-semibold text-content">
                  {navigation?.errorDetails?.title || (isServerOffline ? 'Unable to reach browser server' : 'Browser Session Disconnected')}
                </h2>
                <p className="text-xs text-content-secondary mt-0.5 leading-relaxed">
                  {isServerOffline
                    ? 'The remote Chromium browser worker is currently unreachable at the configured endpoint.'
                    : (navigation?.errorDetails?.message || error || 'The browser session ended or lost connection.')}
                </p>
              </div>
            </div>

            {/* Current Target Server Endpoint Diagnostics */}
            {isServerOffline && (
              <div className="bg-surface-50 rounded-lg p-3 border border-border space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-content-muted text-[11px] font-mono uppercase">Target Endpoint:</span>
                  <span className="font-mono text-content font-medium truncate max-w-[220px]">
                    {getDefaultWsUrl()}
                  </span>
                </div>

                <div className="pt-2 border-t border-border/80 space-y-1.5">
                  <div className="flex items-center space-x-1.5 text-content text-xs font-medium">
                    <Terminal className="w-3.5 h-3.5 text-accent-blue" />
                    <span>Run backend locally:</span>
                  </div>
                  <div
                    onClick={() => {
                      navigator.clipboard.writeText('npm run start:server');
                      setCopiedCmd(true);
                      setTimeout(() => setCopiedCmd(false), 2000);
                    }}
                    className="bg-content text-surface-100 p-2 rounded text-[11px] font-mono flex items-center justify-between cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <span>npm run start:server</span>
                    <span className="text-[10px] text-content-muted">
                      {copiedCmd ? 'Copied!' : 'Click to copy'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* URL information if browsing a website */}
            {currentTargetUrl && !isServerOffline && (
              <div className="bg-surface-50 p-2.5 rounded-lg border border-border font-mono text-[11px] text-content-muted truncate">
                {currentTargetUrl}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-border">
              {onExit ? (
                <button
                  type="button"
                  onClick={onExit}
                  className="flex items-center space-x-1.5 px-3 py-1.5 text-xs text-content-secondary hover:text-content hover:bg-surface-100 rounded-md transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Exit Session</span>
                </button>
              ) : <div />}

              <div className="flex items-center space-x-2">
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="flex items-center space-x-1 px-3 py-1.5 bg-surface-100 hover:bg-surface-200 text-content text-xs font-medium rounded-md border border-border transition-colors"
                  >
                    <Settings className="w-3.5 h-3.5 text-content-secondary" />
                    <span>Server Settings</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onReconnect}
                  className="flex items-center space-x-1 px-4 py-1.5 bg-accent-blue hover:bg-blue-700 text-white text-xs font-medium rounded-md transition-colors shadow-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Try Again</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
