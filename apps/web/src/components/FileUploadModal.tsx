'use client';

import React, { useState, useRef } from 'react';
import { Upload, X, File, Image as ImageIcon, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { getApiBaseUrl } from '../lib/wsUrl';

interface FileUploadModalProps {
  isOpen: boolean;
  sessionId?: string;
  isMultiple?: boolean;
  onClose: () => void;
  onUploadSuccess?: (fileCount: number) => void;
}

export function FileUploadModal({
  isOpen,
  sessionId,
  isMultiple = false,
  onClose,
  onUploadSuccess,
}: FileUploadModalProps) {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleFileSelection = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setSuccessMessage(null);

    const fileList = Array.from(files);
    const oversized = fileList.filter((f) => f.size > 25 * 1024 * 1024);
    if (oversized.length > 0) {
      setError(`File "${oversized[0].name}" exceeds maximum allowed size of 25 MB.`);
      return;
    }

    setSelectedFiles(isMultiple ? fileList : [fileList[0]]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files) {
      handleFileSelection(e.dataTransfer.files);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(',')[1] || '';
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleUpload = async () => {
    if (!sessionId) {
      setError('No active browser session.');
      return;
    }

    if (selectedFiles.length === 0) {
      setError('Please select at least one file to upload.');
      return;
    }

    setIsUploading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const preparedFiles = await Promise.all(
        selectedFiles.map(async (f) => ({
          name: f.name,
          type: f.type || 'application/octet-stream',
          data: await readFileAsBase64(f),
        }))
      );

      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/api/sessions/${sessionId}/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files: preparedFiles }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to upload files to remote browser.');
      }

      setSuccessMessage(`Successfully sent ${selectedFiles.length} file(s) to remote browser.`);
      onUploadSuccess?.(selectedFiles.length);

      setTimeout(() => {
        setSelectedFiles([]);
        setSuccessMessage(null);
        onClose();
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsUploading(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white border border-border rounded shadow-md w-full max-w-lg overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface-50">
          <div className="flex items-center gap-2 text-content text-sm font-semibold">
            <Upload className="w-4 h-4 text-content-secondary" />
            <span>Upload File to Browser</span>
          </div>
          <button
            onClick={onClose}
            disabled={isUploading}
            aria-label="Close"
            className="text-content-secondary hover:text-content p-1 rounded hover:bg-surface-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 space-y-3">
          {/* Dropzone */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => fileInputRef.current?.click()}
            className="border border-dashed border-border hover:border-accent-blue rounded p-6 text-center cursor-pointer bg-surface-50 hover:bg-white transition-colors flex flex-col items-center justify-center"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple={isMultiple}
              onChange={(e) => handleFileSelection(e.target.files)}
              className="hidden"
            />
            <div className="w-9 h-9 rounded bg-surface-100 text-content-secondary flex items-center justify-center mb-2">
              <Upload className="w-4 h-4" />
            </div>
            <p className="text-xs font-medium text-content">
              Click to select or drag and drop files here
            </p>
            <p className="text-[11px] text-content-secondary mt-0.5">
              Supports images (PNG, JPG, WebP), documents, and files up to 25 MB.
            </p>
          </div>

          {/* Selected Files List */}
          {selectedFiles.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {selectedFiles.map((file, idx) => {
                const isImg = file.type.startsWith('image/');
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 rounded bg-surface-50 border border-border text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      {isImg ? (
                        <ImageIcon className="w-3.5 h-3.5 text-content-secondary shrink-0" />
                      ) : (
                        <File className="w-3.5 h-3.5 text-content-secondary shrink-0" />
                      )}
                      <span className="text-content truncate font-mono">{file.name}</span>
                    </div>
                    <span className="text-content-secondary font-mono text-[11px] shrink-0 ml-2">
                      {formatBytes(file.size)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="flex items-center gap-2 p-2.5 rounded bg-red-50 border border-red-200 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Success Message */}
          {successMessage && (
            <div className="flex items-center gap-2 p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-border bg-surface-50">
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="px-3 py-1.5 text-xs font-medium text-content-secondary hover:bg-surface-100 rounded transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={selectedFiles.length === 0 || isUploading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-hover disabled:bg-surface-200 disabled:text-content-muted text-white rounded text-xs font-medium transition-colors"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Sending...</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                <span>Send to Browser</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
