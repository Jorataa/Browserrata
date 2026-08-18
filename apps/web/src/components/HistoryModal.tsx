'use client';

import React, { useState, useEffect } from 'react';
import { History, Trash2, X, Search, Globe, Clock, ExternalLink } from 'lucide-react';
import { HistoryEntry } from '@browserrata/shared';

interface HistoryModalProps {
  isOpen: boolean;
  profileId?: string;
  onClose: () => void;
  onNavigate: (url: string) => void;
  onFetchHistory: (profileId: string) => Promise<HistoryEntry[]>;
  onClearHistory: (profileId: string) => Promise<boolean>;
}

export function HistoryModal({
  isOpen,
  profileId,
  onClose,
  onNavigate,
  onFetchHistory,
  onClearHistory,
}: HistoryModalProps) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen && profileId) {
      setIsLoading(true);
      onFetchHistory(profileId)
        .then(setHistory)
        .finally(() => setIsLoading(false));
    }
  }, [isOpen, profileId, onFetchHistory]);

  if (!isOpen) return null;

  const handleClear = async () => {
    if (profileId && confirm('Clear all history for this profile?')) {
      await onClearHistory(profileId);
      setHistory([]);
    }
  };

  const handleEntryClick = (url: string) => {
    onNavigate(url);
    onClose();
  };

  const filteredHistory = history.filter(
    (item) =>
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.url.toLowerCase().includes(search.toLowerCase())
  );

  const formatTime = (timestamp: number) => {
    const d = new Date(timestamp);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (timestamp: number) => {
    const d = new Date(timestamp);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white border border-border rounded shadow-md w-full max-w-xl max-h-[80vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface-50">
          <div className="flex items-center gap-2 text-content text-sm font-semibold">
            <History className="w-4 h-4 text-content-secondary" />
            <span>History</span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-content-secondary hover:text-content p-1 rounded hover:bg-surface-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Actions Bar */}
        <div className="p-3 border-b border-border flex items-center gap-2 bg-white">
          <div className="relative flex-1 flex items-center">
            <Search className="w-3.5 h-3.5 text-content-secondary absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search history..."
              className="w-full bg-surface-50 text-content text-xs pl-8 pr-3 py-1.5 rounded border border-border focus:outline-none focus:border-accent-blue font-mono"
            />
          </div>
          <button
            onClick={handleClear}
            disabled={history.length === 0}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-surface-50 disabled:opacity-40 text-red-600 border border-border rounded text-xs transition-colors shrink-0 font-medium"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-content-secondary">Loading history...</div>
          ) : filteredHistory.length === 0 ? (
            <div className="py-12 text-center text-xs text-content-secondary">
              {search ? 'No matching history entries found.' : 'No browsing history recorded yet.'}
            </div>
          ) : (
            filteredHistory.map((item) => (
              <div
                key={item.id}
                onClick={() => handleEntryClick(item.url)}
                className="flex items-center justify-between p-2 rounded hover:bg-surface-50 border border-transparent hover:border-border cursor-pointer group transition-colors"
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Globe className="w-3.5 h-3.5 text-content-muted shrink-0" />
                  <div className="truncate text-left">
                    <p className="text-xs text-content font-medium truncate">
                      {item.title || item.url}
                    </p>
                    <p className="text-[11px] text-content-secondary truncate font-mono">{item.url}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-content-secondary font-mono shrink-0 ml-3">
                  <Clock className="w-3 h-3 text-content-muted" />
                  <span>
                    {formatDate(item.timestamp)} {formatTime(item.timestamp)}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-content-muted" />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
