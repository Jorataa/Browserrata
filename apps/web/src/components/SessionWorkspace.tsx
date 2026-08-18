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
import { ViewportSize } from '@browserrata/shared';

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
  const [isFullscreen, setIsFullscreen] = useState(false);

  const { fetchHistory, clearHistory, deleteProfile } = useProfiles();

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
      const res = await fetch(`/api/profiles/${profId}/bookmarks/${bookmarkId}`, {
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
        onToggleFullscreen={handleToggleFullscreen}
      />

      {/* Subtle Loading Indicator Banner */}
      {navigation.isLoading && (
        <div className="bg-slate-900 text-slate-300 text-[11px] font-mono py-0.5 px-3 text-center tracking-widest shrink-0 select-none border-b border-slate-800">
          ──────────── loading ────────────
        </div>
      )}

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
    </div>
  );
}
