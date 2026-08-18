'use client';

import React, { useState } from 'react';
import { Bookmark as BookmarkIcon, Trash2, X, Search, Globe, ExternalLink } from 'lucide-react';
import { Bookmark } from '@browserrata/shared';

interface BookmarksModalProps {
  isOpen: boolean;
  bookmarks: Bookmark[];
  onClose: () => void;
  onNavigate: (url: string) => void;
  onDeleteBookmark: (profileId: string, bookmarkId: string) => Promise<boolean>;
  profileId?: string;
}

export function BookmarksModal({
  isOpen,
  bookmarks,
  onClose,
  onNavigate,
  onDeleteBookmark,
  profileId,
}: BookmarksModalProps) {
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const handleEntryClick = (url: string) => {
    onNavigate(url);
    onClose();
  };

  const handleDelete = async (e: React.MouseEvent, bookmarkId: string) => {
    e.stopPropagation();
    if (profileId) {
      await onDeleteBookmark(profileId, bookmarkId);
    }
  };

  const filteredBookmarks = bookmarks.filter(
    (b) =>
      b.title.toLowerCase().includes(search.toLowerCase()) ||
      b.url.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white border border-border rounded shadow-md w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface-50">
          <div className="flex items-center gap-2 text-content text-sm font-semibold">
            <BookmarkIcon className="w-4 h-4 text-amber-500 fill-amber-500" />
            <span>Bookmarks ({bookmarks.length})</span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-content-secondary hover:text-content p-1 rounded hover:bg-surface-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-border bg-white">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-content-secondary absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bookmarks..."
              className="w-full bg-surface-50 text-content text-xs pl-8 pr-3 py-1.5 rounded border border-border focus:outline-none focus:border-accent-blue font-mono"
            />
          </div>
        </div>

        {/* Bookmarks List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredBookmarks.length === 0 ? (
            <div className="py-12 text-center text-xs text-content-secondary">
              {search
                ? 'No matching bookmarks found.'
                : 'No bookmarks saved yet. Click the star icon in the address bar to bookmark any page.'}
            </div>
          ) : (
            filteredBookmarks.map((item) => (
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

                <div className="flex items-center gap-1 shrink-0 ml-3">
                  <button
                    onClick={(e) => handleDelete(e, item.id)}
                    title="Remove Bookmark"
                    className="p-1.5 text-content-secondary hover:text-red-600 hover:bg-surface-100 rounded transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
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
