'use client';

import React, { useState } from 'react';
import {
  Globe,
  Shield,
  Zap,
  ArrowRight,
  Monitor,
  Cpu,
  UserCheck,
  Bookmark as BookmarkIcon,
  Server,
} from 'lucide-react';
import { DEMO_URLS } from '../lib/constants';

interface LandingHeroProps {
  onLaunch: (url: string) => void;
  onOpenProfiles: () => void;
  onOpenServerSettings?: () => void;
}

export function LandingHero({ onLaunch, onOpenProfiles, onOpenServerSettings }: LandingHeroProps) {
  const [url, setUrl] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLaunch(url.trim());
  };

  return (
    <div className="min-h-screen bg-background flex flex-col justify-between">
      {/* Header */}
      <header className="border-b border-border bg-white/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent-blue flex items-center justify-center text-white shadow-xs">
              <Monitor className="w-4 h-4" />
            </div>
            <span className="font-semibold text-[15px] tracking-tight text-content">Browserrata</span>
          </div>

          <div className="flex items-center space-x-2 text-xs">
            {onOpenServerSettings && (
              <button
                type="button"
                onClick={onOpenServerSettings}
                title="Browser Server Connection Settings"
                className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-md text-content-secondary hover:text-content hover:bg-surface-100 transition-colors border border-border"
              >
                <Server className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Server</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenProfiles}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-md bg-surface-100 hover:bg-surface-200 text-content-secondary hover:text-content border border-border font-medium transition-colors"
            >
              <UserCheck className="w-3.5 h-3.5 text-accent-blue" />
              <span>My Profiles</span>
            </button>
            <button
              type="button"
              onClick={() => onLaunch(url.trim())}
              className="px-3 py-1.5 bg-accent-blue hover:bg-blue-700 text-white rounded-md font-medium transition-colors shadow-xs"
            >
              Quick Launch
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-5xl mx-auto px-6 py-16 flex-1 flex flex-col items-center justify-center text-center">
        {/* Badge */}
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 mb-8 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Persistent Cloud Browser Environments</span>
        </div>

        {/* Main Heading */}
        <h1 className="text-4xl sm:text-[56px] font-bold tracking-tight text-content max-w-3xl leading-[1.08]">
          Your Browser,{' '}
          <span className="text-accent-blue">In&nbsp;The&nbsp;Cloud</span>.
        </h1>

        {/* Subtitle */}
        <p className="mt-5 text-base sm:text-lg text-content-secondary max-w-2xl leading-relaxed">
          Launch persistent sandboxed Chromium sessions. Cookies, local storage,
          history, and bookmarks survive across launches.
        </p>

        {/* Launch Form */}
        <div className="w-full max-w-xl mt-10">
          <form
            onSubmit={handleSubmit}
            className="p-1 bg-white rounded-xl border border-border shadow-md flex flex-col sm:flex-row gap-1.5"
          >
            <div className="relative flex-1 flex items-center">
              <Globe className="w-4 h-4 text-content-muted absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Enter URL (e.g. https://example.com)"
                className="w-full bg-surface-50 text-content text-sm pl-10 pr-4 py-2.5 rounded-lg border border-border focus:border-accent-blue focus:ring-1 focus:ring-accent-blue/30 focus:outline-none font-mono placeholder:text-content-muted placeholder:font-sans"
              />
            </div>
            <button
              type="submit"
              className="flex items-center justify-center space-x-2 px-5 py-2.5 bg-accent-blue hover:bg-blue-700 text-white font-medium text-sm rounded-lg transition-colors shrink-0 shadow-xs"
            >
              <span>Launch Browser</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Preset URLs */}
          <div className="mt-3 flex items-center justify-center flex-wrap gap-2 text-xs">
            <span className="text-content-muted">Try:</span>
            {DEMO_URLS.map((demo) => (
              <button
                key={demo.name}
                type="button"
                onClick={() => setUrl(demo.url)}
                className="px-2 py-0.5 rounded-md bg-surface-100 hover:bg-surface-200 text-content-secondary hover:text-content transition-colors border border-border font-mono text-[11px]"
              >
                {demo.name}
              </button>
            ))}
            <span className="text-border-strong">|</span>
            <button
              type="button"
              onClick={onOpenProfiles}
              className="text-accent-blue hover:text-blue-700 font-medium underline-offset-4 hover:underline"
            >
              Browse saved profiles →
            </button>
          </div>
        </div>

        {/* Core Capabilities */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-16 text-left w-full">
          <div className="p-5 rounded-xl bg-white border border-border hover:border-border-strong transition-colors shadow-xs">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-accent-blue flex items-center justify-center mb-3">
              <Cpu className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-content">Remote Chromium</h3>
            <p className="mt-1 text-xs text-content-secondary leading-relaxed">
              Real headless Chromium instances executed in isolated workers via Playwright.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white border border-border hover:border-border-strong transition-colors shadow-xs">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
              <UserCheck className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-content">Persistent Profiles</h3>
            <p className="mt-1 text-xs text-content-secondary leading-relaxed">
              Cookies, logins, localStorage, and IndexedDB survive between browser restarts.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white border border-border hover:border-border-strong transition-colors shadow-xs">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
              <BookmarkIcon className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-content">Bookmarks & History</h3>
            <p className="mt-1 text-xs text-content-secondary leading-relaxed">
              Save favorite sites, search past history, and restore tab state effortlessly.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white border border-border hover:border-border-strong transition-colors shadow-xs">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-accent-blue flex items-center justify-center mb-3">
              <Zap className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-content">Low Latency Stream</h3>
            <p className="mt-1 text-xs text-content-secondary leading-relaxed">
              Direct Chromium compositor screencasting with bi-directional input forwarding.
            </p>
          </div>
        </div>

        {/* Security Note */}
        <div className="mt-10 text-left w-full p-5 rounded-xl bg-white border border-border shadow-xs">
          <div className="flex items-center space-x-2 mb-2">
            <Shield className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-semibold text-content">Security & Isolation</h3>
          </div>
          <p className="text-xs text-content-secondary leading-relaxed max-w-3xl">
            Each profile is kept in an isolated user directory with bounded storage limits and automated
            SSRF filtering. Third-party authentication occurs inside
            the remote Chromium context without credentials being intercepted.
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-5 text-center text-xs text-content-muted">
        <p>Browserrata • Persistent Cloud Browser</p>
      </footer>
    </div>
  );
}
