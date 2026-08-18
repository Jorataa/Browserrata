'use client';

import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Lock,
  Globe,
  Star,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  History,
  Bookmark as BookmarkIcon,
  Upload,
  Clipboard,
  Server,
  LogOut,
  Activity,
} from 'lucide-react';
import { Bookmark, NavigationState, SessionInfo, SessionStatus, ViewportSize, normalizeUrl } from '@browserrata/shared';
import { RESOLUTION_PRESETS } from '../lib/constants';

interface BrowserChromeProps {
  navigation: NavigationState;
  sessionInfo: SessionInfo | null;
  status: SessionStatus | 'disconnected' | 'connecting';
  bookmarks: Bookmark[];
  fps?: number;
  latencyMs?: number;
  remainingMs?: number;
  onNavigate: (url: string) => void;
  onBack: () => void;
  onForward: () => void;
  onReload: (ignoreCache?: boolean) => void;
  onToggleBookmark: () => void;
  onSetViewport: (viewport: ViewportSize) => void;
  onEndSession?: () => void;
  onOpenPasteModal?: () => void;
  onOpenUploadModal?: () => void;
  onOpenHistoryModal?: () => void;
  onOpenBookmarksModal?: () => void;
  onOpenServerSettings?: () => void;
  onToggleFullscreen?: () => void;
}

export function BrowserChrome({
  navigation,
  sessionInfo,
  status,
  bookmarks,
  fps = 0,
  latencyMs = 0,
  onNavigate,
  onBack,
  onForward,
  onReload,
  onToggleBookmark,
  onSetViewport,
  onEndSession,
  onOpenPasteModal,
  onOpenUploadModal,
  onOpenHistoryModal,
  onOpenBookmarksModal,
  onOpenServerSettings,
  onToggleFullscreen,
}: BrowserChromeProps) {
  const [inputUrl, setInputUrl] = useState(navigation.url || '');
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setInputUrl(navigation.url || '');
    }
  }, [navigation.url]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (navigation.isLoading) return;
    if (inputUrl.trim()) {
      const normalized = normalizeUrl(inputUrl.trim());
      setInputUrl(normalized);
      onNavigate(normalized);
    }
  };

  const handleCopyUrl = () => {
    if (navigation.url) {
      navigator.clipboard.writeText(navigation.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const toggleFullscreenLocal = () => {
    if (onToggleFullscreen) {
      onToggleFullscreen();
    }
    setIsFullscreen(!document.fullscreenElement);
  };

  const isSecure = navigation.url?.startsWith('https://');
  const isBookmarked = navigation.isBookmarked || sessionInfo?.isBookmarked;
  const isDisconnected = status === 'disconnected' || status === 'terminated';
  const isConnected = status === 'ready' || status === 'active' || status === 'navigating' || status === 'idle';

  return (
    <header className="bg-white border-b border-border select-none shrink-0 z-10">
      {/* Main Address & Control Bar */}
      <div className="flex items-center gap-1.5 px-3 py-2">
        {/* Navigation Controls */}
        <div className="flex items-center gap-0.5">
          <button
            onClick={onBack}
            disabled={!navigation.canGoBack || isDisconnected}
            title="Back"
            aria-label="Back"
            className="p-1.5 rounded-md text-content-secondary hover:text-content hover:bg-surface-100 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            onClick={onForward}
            disabled={!navigation.canGoForward || isDisconnected}
            title="Forward"
            aria-label="Forward"
            className="p-1.5 rounded-md text-content-secondary hover:text-content hover:bg-surface-100 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => onReload()}
            disabled={isDisconnected}
            title={navigation.isLoading ? 'Stop' : 'Reload'}
            aria-label="Reload"
            className="p-1.5 rounded-md text-content-secondary hover:text-content hover:bg-surface-100 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors"
          >
            <RotateCw
              className={`w-4 h-4 ${navigation.isLoading ? 'animate-spin text-accent-blue' : ''}`}
            />
          </button>
        </div>

        {/* Address Bar Form */}
        <form onSubmit={handleSubmit} className="flex-1 relative flex items-center min-w-[200px]">
          <div className="absolute left-2.5 flex items-center pointer-events-none text-content-secondary">
            {isSecure ? (
              <Lock className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Globe className="w-3.5 h-3.5 text-content-muted" />
            )}
          </div>

          <input
            ref={inputRef}
            type="text"
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            placeholder="Enter website address (e.g. google.com, wikipedia.org)..."
            spellCheck={false}
            autoComplete="off"
            className="w-full bg-surface-50 hover:bg-white focus:bg-white text-content text-[13px] pl-8 pr-24 py-1.5 rounded-lg border border-border focus:border-accent-blue focus:ring-1 focus:ring-accent-blue/30 focus:outline-none transition-colors font-mono placeholder:text-content-muted placeholder:font-sans"
          />

          {/* Action icons in Address Bar */}
          <div className="absolute right-1.5 flex items-center gap-1">
            {navigation.url && navigation.url !== 'about:blank' && (
              <>
                {/* Bookmark current page */}
                <button
                  type="button"
                  onClick={onToggleBookmark}
                  title={isBookmarked ? 'Bookmarked' : 'Bookmark this page'}
                  className="p-1 text-content-muted hover:text-amber-500 hover:bg-surface-100 rounded transition-colors"
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      isBookmarked ? 'text-amber-500 fill-amber-500' : 'text-content-muted'
                    }`}
                  />
                </button>

                {/* Copy URL */}
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  title="Copy URL"
                  className="p-1 text-content-muted hover:text-content hover:bg-surface-100 rounded transition-colors"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </>
            )}

            <button
              type="submit"
              disabled={isDisconnected || !inputUrl.trim()}
              className="px-2.5 py-1 bg-accent-blue hover:bg-blue-700 disabled:bg-surface-200 disabled:text-content-muted text-white rounded-md text-xs font-medium transition-colors"
            >
              Go
            </button>
          </div>

          {/* Loading Progress Bar */}
          {navigation.isLoading && (
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-accent-blue/80 overflow-hidden rounded-b">
              <div className="h-full bg-accent-blue animate-pulse w-full" />
            </div>
          )}
        </form>

        {/* Toolbar Utilities */}
        <div className="flex items-center gap-1 text-content-secondary">
          {/* Resolution Selector */}
          <select
            value={
              sessionInfo?.viewport
                ? `${sessionInfo.viewport.width}x${sessionInfo.viewport.height}`
                : '1280x800'
            }
            onChange={(e) => {
              const [w, h] = e.target.value.split('x').map(Number);
              onSetViewport({ width: w, height: h });
            }}
            title="Viewport Resolution"
            aria-label="Viewport Resolution"
            className="bg-surface-50 text-content text-xs py-1.5 px-2 rounded-md border border-border hover:border-border-strong focus:outline-none focus:border-accent-blue hidden sm:block font-mono"
          >
            {RESOLUTION_PRESETS.map((preset) => (
              <option
                key={`${preset.viewport.width}x${preset.viewport.height}`}
                value={`${preset.viewport.width}x${preset.viewport.height}`}
              >
                {preset.viewport.width}×{preset.viewport.height}
              </option>
            ))}
          </select>

          {/* Paste Text Input Modal */}
          {onOpenPasteModal && (
            <button
              onClick={onOpenPasteModal}
              title="Paste Text to Remote Browser"
              aria-label="Paste Text"
              className="p-1.5 rounded-md hover:bg-surface-100 hover:text-content transition-colors"
            >
              <Clipboard className="w-4 h-4" />
            </button>
          )}

          {/* File Upload Modal */}
          {onOpenUploadModal && (
            <button
              onClick={onOpenUploadModal}
              title="Upload File or Picture to Browser"
              aria-label="Upload File"
              className="p-1.5 rounded-md hover:bg-surface-100 hover:text-content transition-colors"
            >
              <Upload className="w-4 h-4" />
            </button>
          )}

          {/* Bookmarks */}
          {onOpenBookmarksModal && (
            <button
              onClick={onOpenBookmarksModal}
              title="Bookmarks"
              aria-label="Bookmarks"
              className="p-1.5 rounded-md hover:bg-surface-100 hover:text-content transition-colors"
            >
              <BookmarkIcon className="w-4 h-4" />
            </button>
          )}

          {/* History */}
          {onOpenHistoryModal && (
            <button
              onClick={onOpenHistoryModal}
              title="History"
              aria-label="History"
              className="p-1.5 rounded-md hover:bg-surface-100 hover:text-content transition-colors"
            >
              <History className="w-4 h-4" />
            </button>
          )}

          {/* Server Connection Status & Settings */}
          {onOpenServerSettings && (
            <button
              onClick={onOpenServerSettings}
              title={`Browser Server: ${isConnected ? 'Online' : 'Disconnected'} (${latencyMs}ms)`}
              aria-label="Server Settings"
              className={`p-1.5 rounded-md transition-colors flex items-center space-x-1 ${
                isConnected
                  ? 'text-emerald-600 hover:bg-emerald-50'
                  : 'text-amber-600 hover:bg-amber-50'
              }`}
            >
              <Server className="w-4 h-4" />
              {latencyMs > 0 && isConnected && (
                <span className="text-[10px] font-mono hidden md:inline">{latencyMs}ms</span>
              )}
            </button>
          )}

          {/* Fullscreen */}
          <button
            onClick={toggleFullscreenLocal}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            aria-label="Fullscreen"
            className="p-1.5 rounded-md hover:bg-surface-100 hover:text-content transition-colors"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          {/* Exit / End Session */}
          {onEndSession && (
            <button
              onClick={onEndSession}
              title="Exit Session"
              aria-label="Exit Session"
              className="p-1.5 rounded-md text-content-muted hover:text-red-600 hover:bg-red-50 transition-colors ml-1"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Bookmarks Bar if any */}
      {bookmarks.length > 0 && (
        <div className="flex items-center gap-1 px-3 py-1 bg-surface-50 border-t border-border/60 overflow-x-auto text-xs">
          {bookmarks.map((bm) => (
            <button
              key={bm.id}
              onClick={() => onNavigate(bm.url)}
              title={bm.url}
              className="flex items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-white text-content-secondary hover:text-content border border-transparent hover:border-border truncate max-w-[200px] shrink-0 transition-colors"
            >
              <Globe className="w-3 h-3 text-content-muted shrink-0" />
              <span className="truncate">{bm.title || bm.url}</span>
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
