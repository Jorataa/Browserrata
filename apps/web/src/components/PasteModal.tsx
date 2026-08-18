'use client';

import React, { useState } from 'react';
import { Clipboard, Send, X } from 'lucide-react';

interface PasteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendText: (text: string) => void;
}

export function PasteModal({ isOpen, onClose, onSendText }: PasteModalProps) {
  const [text, setText] = useState('');

  if (!isOpen) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (text) {
      onSendText(text);
      setText('');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white border border-border rounded shadow-md w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface-50">
          <div className="flex items-center gap-2 text-content text-sm font-semibold">
            <Clipboard className="w-4 h-4 text-content-secondary" />
            <span>Send Text to Remote Browser</span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-content-secondary hover:text-content p-1 rounded hover:bg-surface-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSend} className="p-4 space-y-3">
          <p className="text-xs text-content-secondary leading-relaxed">
            Type or paste text here to insert directly into the focused element in the remote browser.
          </p>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste text here..."
            rows={4}
            autoFocus
            className="w-full bg-surface-50 border border-border rounded p-2.5 text-xs text-content font-mono focus:outline-none focus:border-accent-blue transition-colors resize-none"
          />

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-content-secondary hover:bg-surface-50 rounded transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!text}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-hover disabled:bg-surface-200 disabled:text-content-muted text-white text-xs font-medium rounded transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Input</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
