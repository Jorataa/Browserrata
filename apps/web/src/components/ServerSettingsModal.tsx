'use client';

import React, { useState, useEffect } from 'react';
import {
  Server,
  X,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Terminal,
  Activity,
  Zap,
} from 'lucide-react';
import {
  getCustomServerEndpoint,
  setCustomServerEndpoint,
  getDefaultWsUrl,
  getApiBaseUrl,
} from '../lib/wsUrl';

interface ServerSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEndpointChanged?: () => void;
}

export function ServerSettingsModal({
  isOpen,
  onClose,
  onEndpointChanged,
}: ServerSettingsModalProps) {
  const [customEndpoint, setCustomEndpoint] = useState('');
  const [testing, setTesting] = useState(false);
  const [healthStatus, setHealthStatus] = useState<{
    success: boolean;
    message: string;
    details?: any;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      const current = getCustomServerEndpoint() || '';
      setCustomEndpoint(current);
      checkHealth(current || getApiBaseUrl());
    }
  }, [isOpen]);

  const checkHealth = async (targetUrl?: string) => {
    setTesting(true);
    setHealthStatus(null);
    try {
      let base = (targetUrl || customEndpoint || getApiBaseUrl()).trim();
      if (!base) {
        base = getApiBaseUrl();
      }
      // Normalize base url
      if (base.startsWith('wss://')) base = base.replace(/^wss:\/\//, 'https://');
      if (base.startsWith('ws://')) base = base.replace(/^ws:\/\//, 'http://');
      if (!base.startsWith('http://') && !base.startsWith('https://')) {
        base = `https://${base}`;
      }
      base = base.replace(/\/ws$/, '').replace(/\/+$/, '');

      const start = Date.now();
      const res = await fetch(`${base}/health`, {
        signal: AbortSignal.timeout(5000),
      });
      const rtt = Date.now() - start;

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }

      const data = await res.json();
      setHealthStatus({
        success: true,
        message: `Connected successfully (${rtt}ms)`,
        details: data,
      });
    } catch (err: any) {
      setHealthStatus({
        success: false,
        message: err?.message || 'Connection failed or timed out',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    const trimmed = customEndpoint.trim();
    setCustomServerEndpoint(trimmed || null);
    if (onEndpointChanged) onEndpointChanged();
    onClose();
  };

  const handleReset = () => {
    setCustomServerEndpoint(null);
    setCustomEndpoint('');
    if (onEndpointChanged) onEndpointChanged();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="bg-white border border-border rounded-xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent-blue/10 text-accent-blue flex items-center justify-center">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-content">Browser Server Connection</h2>
              <p className="text-[11px] text-content-secondary">
                Configure remote Chromium worker endpoint
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-md text-content-muted hover:text-content hover:bg-surface-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {/* Current Resolved Endpoints */}
          <div className="bg-surface-50 rounded-lg p-3 border border-border space-y-1.5 text-xs font-mono">
            <div className="flex items-center justify-between text-content-secondary">
              <span className="text-content-muted uppercase text-[10px]">WebSocket Stream:</span>
              <span className="truncate max-w-[280px] text-content font-medium">{getDefaultWsUrl()}</span>
            </div>
            <div className="flex items-center justify-between text-content-secondary">
              <span className="text-content-muted uppercase text-[10px]">REST API:</span>
              <span className="truncate max-w-[280px] text-content font-medium">{getApiBaseUrl()}</span>
            </div>
          </div>

          {/* Connection Test Result */}
          {healthStatus && (
            <div
              className={`p-3 rounded-lg border flex items-start space-x-2.5 text-xs ${
                healthStatus.success
                  ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                  : 'bg-red-50/80 border-red-200 text-red-800'
              }`}
            >
              {healthStatus.success ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 space-y-1">
                <p className="font-medium">{healthStatus.message}</p>
                {healthStatus.details && (
                  <p className="text-[11px] opacity-80 font-mono">
                    Sessions: {healthStatus.details.activeSessions}/{healthStatus.details.maxSessions} •
                    Uptime: {healthStatus.details.uptimeSeconds}s • Version:{' '}
                    {healthStatus.details.version}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Custom Endpoint Input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-content">
              Custom Server Endpoint
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={customEndpoint}
                onChange={(e) => setCustomEndpoint(e.target.value)}
                placeholder="e.g. http://localhost:3001 or https://browser.yourdomain.com"
                className="flex-1 bg-surface-50 text-content text-xs px-3 py-2 rounded-lg border border-border focus:outline-none focus:border-accent-blue font-mono placeholder:text-content-muted placeholder:font-sans"
              />
              <button
                type="button"
                onClick={() => checkHealth()}
                disabled={testing}
                className="px-3 py-2 bg-surface-100 hover:bg-surface-200 text-content text-xs font-medium rounded-lg border border-border transition-colors flex items-center space-x-1.5 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
                <span>Test</span>
              </button>
            </div>
            <p className="text-[11px] text-content-secondary">
              Leave empty to automatically connect to default backend or localhost.
            </p>
          </div>

          {/* Local / Self-Hosted Quick Guide */}
          <div className="bg-surface-50 rounded-lg p-3 border border-border space-y-2">
            <div className="flex items-center space-x-1.5 text-content font-medium text-xs">
              <Terminal className="w-3.5 h-3.5 text-accent-blue" />
              <span>Need to run the browser worker locally?</span>
            </div>
            <div className="bg-content text-surface-100 p-2 rounded text-[11px] font-mono select-all">
              npm run start:server
            </div>
            <p className="text-[11px] text-content-secondary">
              Runs Playwright headless Chromium on port 3001 with full screencast and CDP forwarding.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-border bg-surface-50">
          <button
            type="button"
            onClick={handleReset}
            className="text-xs text-content-secondary hover:text-red-600 transition-colors"
          >
            Reset to Default
          </button>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-content-secondary hover:bg-surface-100 rounded-md transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-1.5 bg-accent-blue hover:bg-blue-700 text-white rounded-md text-xs font-medium transition-colors"
            >
              Save &amp; Connect
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
