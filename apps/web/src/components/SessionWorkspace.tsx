'use client';

import React, { useState, useCallback } from 'react';
import { useRemoteBrowser } from '../hooks/useRemoteBrowser';
import { useProfiles } from '../hooks/useProfiles';
import { BrowserChrome } from './BrowserChrome';
import { BrowserViewport } from './BrowserViewport';
import { PasteModal } from './PasteModal';
import { HistoryModal } from './HistoryModal';
import { BookmarksModal } from './BookmarksModal';
import { FileUploadModal } from './FileUploadModal';
import { ServerSettingsModal } from './ServerSettingsModal';
import { ViewportSize } from '@browserrata/shared';
import { getApiBaseUrl } from '../lib/wsUrl';

interface SessionWorkspaceProps {
  sessionId?: string;
  profileId?: string;
  initialUrl?: string;
  onExit?: () => void;
}

export function SessionWorkspace({
  sessionId,
  profileId,
  initialUrl,
  onExit,
}: SessionWorkspaceProps) {
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isBookmarksModalOpen, setIsBookmarksModalOpen] = useState(false);
  const [isServerSettingsOpen, setIsServerSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const { fetchHistory, clearHistory } = useProfiles();

  const {
    status,
    sessionInfo,
    navigation,
    bookmarks,
    fps,
    latencyMs,
    remainingMs,
    error,
    isFileChooserOpen,
    isMultipleUploads,
    openUploadModal,
    closeUploadModal,
    canvasRef,
    connect,
    navigate,
    goBack,
    goForward,
    reload,
    toggleBookmark,
    setViewport,
    endSession,
    sendMouseEvent,
    sendKeyboardEvent,
  } = useRemoteBrowser({
    sessionId,
    profileId,
    initialUrl,
    autoConnect: true,
  });

  const handleEndSession = () => {
    endSession('user_terminated');
    if (onExit) onExit();
  };

  const handleReconnect = () => {
    connect(undefined, initialUrl, profileId);
  };

  const handleSendText = (text: string) => {
    sendKeyboardEvent({
      type: 'type',
      key: '',
      text,
    });
  };

  const handleDeleteBookmark = useCallback(
    async (profId: string, bookmarkId: string) => {
      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/api/profiles/${profId}/bookmarks/${bookmarkId}`, {
        method: 'DELETE',
      });
      return res.ok;
    },
    []
  );

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const currentViewport: ViewportSize = sessionInfo?.viewport || { width: 1280, height: 800 };
  const effectiveProfileId = profileId || sessionInfo?.profileId;

  return (
    <div className="flex flex-col h-screen w-screen bg-background select-none overflow-hidden">
      {/* Top Browser Chrome Bar */}
      <BrowserChrome
        navigation={navigation}
        sessionInfo={sessionInfo}
        status={status}
        bookmarks={bookmarks}
        fps={fps}
        latencyMs={latencyMs}
        remainingMs={remainingMs}
        onNavigate={navigate}
        onBack={goBack}
        onForward={goForward}
        onReload={reload}
        onToggleBookmark={() => toggleBookmark()}
        onSetViewport={setViewport}
        onEndSession={handleEndSession}
        onOpenPasteModal={() => setIsPasteModalOpen(true)}
        onOpenUploadModal={() => openUploadModal(false)}
        onOpenHistoryModal={() => setIsHistoryModalOpen(true)}
        onOpenBookmarksModal={() => setIsBookmarksModalOpen(true)}
        onOpenServerSettings={() => setIsServerSettingsOpen(true)}
        onToggleFullscreen={handleToggleFullscreen}
      />

      {/* Main Remote Viewport Canvas */}
      <BrowserViewport
        canvasRef={canvasRef}
        sessionInfo={sessionInfo}
        navigation={navigation}
        status={status}
        error={error}
        viewport={currentViewport}
        onMouseEvent={sendMouseEvent}
        onKeyboardEvent={sendKeyboardEvent}
        onReconnect={handleReconnect}
        onNavigate={navigate}
        onOpenSettings={() => setIsServerSettingsOpen(true)}
        onExit={onExit || handleEndSession}
      />

      {/* Modals & Drawers */}
      <PasteModal
        isOpen={isPasteModalOpen}
        onClose={() => setIsPasteModalOpen(false)}
        onSendText={handleSendText}
      />

      <FileUploadModal
        isOpen={isFileChooserOpen}
        sessionId={sessionInfo?.sessionId}
        isMultiple={isMultipleUploads}
        onClose={closeUploadModal}
      />

      <HistoryModal
        isOpen={isHistoryModalOpen}
        profileId={effectiveProfileId}
        onClose={() => setIsHistoryModalOpen(false)}
        onNavigate={navigate}
        onFetchHistory={fetchHistory}
        onClearHistory={clearHistory}
      />

      <BookmarksModal
        isOpen={isBookmarksModalOpen}
        bookmarks={bookmarks}
        profileId={effectiveProfileId}
        onClose={() => setIsBookmarksModalOpen(false)}
        onNavigate={navigate}
        onDeleteBookmark={handleDeleteBookmark}
      />

      <ServerSettingsModal
        isOpen={isServerSettingsOpen}
        onClose={() => setIsServerSettingsOpen(false)}
        onEndpointChanged={handleReconnect}
      />
    </div>
  );
}
