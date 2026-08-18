'use client';

import React, { useCallback, useRef } from 'react';
import {
  KeyboardEventPayload,
  MouseButton,
  MouseEventPayload,
  NavigationState,
  SessionInfo,
  SessionStatus,
  ViewportSize,
} from '@browserrata/shared';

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
}: BrowserViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);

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
        className="browser-viewport max-w-full max-h-full object-contain bg-white"
        style={{
          aspectRatio: `${viewport.width} / ${viewport.height}`,
        }}
      />

      {/* Disconnected / Browser Error Page */}
      {isDisconnected && (
        <div className="absolute inset-0 bg-background flex flex-col items-center justify-center p-6 text-center z-20">
          <div className="max-w-md w-full bg-white border border-border rounded p-8">
            <h2 className="text-base font-semibold text-content mb-2">
              {navigation?.errorDetails?.title || (error && error.toLowerCase().includes('websocket') ? 'Unable to reach browser server' : 'Unable to load this page')}
            </h2>
            <p className="text-xs text-content-secondary leading-relaxed mb-4">
              {navigation?.errorDetails?.message ||
                (error && error.toLowerCase().includes('frame')
                  ? 'This website does not allow embedded browsers. Try opening it directly.'
                  : error || 'Check your network connection and try again.')}
            </p>
            {currentTargetUrl && (
              <p className="text-[11px] font-mono text-content-muted truncate mb-5 max-w-full">
                {currentTargetUrl}
              </p>
            )}
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={onReconnect}
                className="px-4 py-1.5 bg-accent hover:bg-accent-hover text-white text-xs font-medium rounded transition-colors"
              >
                Try Again
              </button>
              {currentTargetUrl && currentTargetUrl.startsWith('http') && (
                <a
                  href={currentTargetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-1.5 bg-white hover:bg-surface-50 text-content border border-border text-xs font-medium rounded transition-colors"
                >
                  Open Directly
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
