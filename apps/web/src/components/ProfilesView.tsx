'use client';

import React, { useState } from 'react';
import {
  User,
  Plus,
  ArrowRight,
  Clock,
  Bookmark as BookmarkIcon,
  History,
  MoreVertical,
  Edit2,
  Trash2,
  Monitor,
  Globe,
  ArrowLeft,
  Server,
} from 'lucide-react';
import { BrowserProfile } from '@browserrata/shared';
import { DEMO_URLS } from '../lib/constants';

interface ProfilesViewProps {
  profiles: BrowserProfile[];
  isLoading: boolean;
  onLaunchProfile: (profileId: string, initialUrl?: string) => void;
  onStopProfile?: (profileId: string) => Promise<any>;
  onCreateProfile: (name: string, color?: string) => Promise<BrowserProfile>;
  onUpdateProfile: (profileId: string, updates: { name?: string; color?: string }) => Promise<BrowserProfile>;
  onDeleteProfile: (profileId: string) => Promise<boolean>;
  onBackToLanding: () => void;
  onOpenServerSettings?: () => void;
}

const COLOR_OPTIONS = [
  '#2563eb', // Blue
  '#10b981', // Emerald
  '#8b5cf6', // Violet
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#06b6d4', // Cyan
];

export function ProfilesView({
  profiles,
  isLoading,
  onLaunchProfile,
  onStopProfile,
  onCreateProfile,
  onUpdateProfile,
  onDeleteProfile,
  onBackToLanding,
  onOpenServerSettings,
}: ProfilesViewProps) {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<BrowserProfile | null>(null);
  const [newProfileName, setNewProfileName] = useState('');
  const [selectedColor, setSelectedColor] = useState(COLOR_OPTIONS[0]);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [customUrl, setCustomUrl] = useState('');

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newProfileName.trim()) {
      await onCreateProfile(newProfileName.trim(), selectedColor);
      setNewProfileName('');
      setIsCreateModalOpen(false);
    }
  };

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingProfile && newProfileName.trim()) {
      await onUpdateProfile(editingProfile.id, {
        name: newProfileName.trim(),
        color: selectedColor,
      });
      setEditingProfile(null);
      setNewProfileName('');
    }
  };

  const handleDelete = async (profileId: string) => {
    if (confirm('Are you sure you want to delete this profile? All cookies, history, and bookmarks will be permanently removed.')) {
      await onDeleteProfile(profileId);
      setMenuOpenId(null);
    }
  };

  const formatTimeAgo = (timestamp: number) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  return (
    <div className="min-h-screen bg-background flex flex-col justify-between">
      {/* Header */}
      <header className="border-b border-border bg-white/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <button
              onClick={onBackToLanding}
              className="p-1.5 text-content-secondary hover:text-content rounded-md hover:bg-surface-100 transition-colors"
              title="Back to Landing Page"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-accent-blue flex items-center justify-center text-white shadow-xs">
                <Monitor className="w-4 h-4" />
              </div>
              <span className="font-semibold text-[15px] tracking-tight text-content">Browserrata</span>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded-md bg-blue-50 text-accent-blue border border-blue-200">
                Profiles
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {onOpenServerSettings && (
              <button
                type="button"
                onClick={onOpenServerSettings}
                title="Browser Server Connection Settings"
                className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-md text-content-secondary hover:text-content hover:bg-surface-100 transition-colors border border-border text-xs"
              >
                <Server className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Server</span>
              </button>
            )}
            <button
              onClick={() => {
                setNewProfileName('');
                setSelectedColor(COLOR_OPTIONS[0]);
                setIsCreateModalOpen(true);
              }}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-accent-blue hover:bg-blue-700 text-white rounded-md text-xs font-medium transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Profile</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-6 py-10 flex-1 w-full">
        {/* Intro */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-content">Cloud Browser Profiles</h1>
            <p className="text-xs text-content-secondary mt-1">
              Select a persistent browser profile. Cookies, logins, local storage, history, and bookmarks survive between sessions.
            </p>
          </div>

          {/* Quick Launch Target URL input */}
          <div className="flex items-center space-x-2 bg-white p-1.5 rounded-lg border border-border text-xs max-w-md w-full sm:w-auto shadow-xs">
            <Globe className="w-3.5 h-3.5 text-content-muted ml-1 shrink-0" />
            <input
              type="text"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="Initial URL (optional)..."
              className="bg-transparent text-content text-xs px-2 py-1 focus:outline-none font-mono w-full sm:w-64"
            />
          </div>
        </div>

        {/* Profiles Grid */}
        {isLoading ? (
          <div className="py-24 text-center text-xs text-content-muted">Loading cloud profiles...</div>
        ) : profiles.length === 0 ? (
          <div className="py-20 text-center border border-dashed border-border rounded-xl p-8 bg-white shadow-xs">
            <User className="w-8 h-8 text-content-muted mx-auto mb-2" />
            <p className="text-sm font-medium text-content">No profiles found</p>
            <p className="text-xs text-content-secondary mt-1">Create your first persistent cloud browser profile to get started.</p>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="mt-4 px-4 py-2 bg-accent-blue hover:bg-blue-700 text-white rounded-md text-xs font-medium transition-colors shadow-xs"
            >
              Create Profile
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {profiles.map((profile) => (
              <div
                key={profile.id}
                className="bg-white hover:bg-surface-50 border border-border hover:border-border-strong rounded-xl p-5 flex flex-col justify-between transition-all group relative shadow-xs"
              >
                <div>
                  {/* Top Bar */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center font-bold text-white text-sm shadow-xs"
                        style={{ backgroundColor: profile.color || '#2563eb' }}
                      >
                        {profile.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-content group-hover:text-accent-blue transition-colors">
                          {profile.name}
                        </h3>
                        <p className="text-[11px] text-content-muted flex items-center space-x-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          <span>Used {formatTimeAgo(profile.lastUsedAt)}</span>
                        </p>
                      </div>
                    </div>

                    {/* Context Menu Button */}
                    <div className="relative">
                      <button
                        onClick={() =>
                          setMenuOpenId(menuOpenId === profile.id ? null : profile.id)
                        }
                        className="p-1 text-content-muted hover:text-content rounded-md hover:bg-surface-100 transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {/* Dropdown Menu */}
                      {menuOpenId === profile.id && (
                        <div className="absolute right-0 top-8 bg-white border border-border rounded-lg shadow-lg py-1 w-32 z-20 text-xs">
                          <button
                            onClick={() => {
                              setEditingProfile(profile);
                              setNewProfileName(profile.name);
                              setSelectedColor(profile.color || COLOR_OPTIONS[0]);
                              setMenuOpenId(null);
                            }}
                            className="w-full px-3 py-1.5 text-left text-content-secondary hover:bg-surface-50 flex items-center space-x-2"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Rename</span>
                          </button>
                          <button
                            onClick={() => handleDelete(profile.id)}
                            className="w-full px-3 py-1.5 text-left text-red-600 hover:bg-red-50 flex items-center space-x-2"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Status Banner */}
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/60 text-[11px]">
                    <div className="flex items-center space-x-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          profile.isActive
                            ? 'bg-emerald-500 animate-pulse'
                            : 'bg-accent-blue'
                        }`}
                      />
                      <span className={profile.isActive ? 'text-emerald-600 font-medium' : 'text-content-secondary'}>
                        {profile.isActive ? 'Active Session Running' : 'Saved to Cloud'}
                      </span>
                    </div>

                    {profile.lastUrl && (
                      <span className="text-content-muted truncate max-w-[140px] font-mono text-[10px]" title={profile.lastUrl}>
                        {profile.lastUrl.replace(/^https?:\/\//, '')}
                      </span>
                    )}
                  </div>

                  {/* Profile Metrics */}
                  <div className="grid grid-cols-2 gap-2 my-3 text-xs font-mono">
                    <div className="bg-surface-50 p-2 rounded-lg border border-border/60 flex items-center space-x-2">
                      <BookmarkIcon className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <div className="truncate">
                        <p className="text-[10px] text-content-muted uppercase">Bookmarks</p>
                        <p className="text-content font-semibold">{profile.bookmarkCount || 0}</p>
                      </div>
                    </div>

                    <div className="bg-surface-50 p-2 rounded-lg border border-border/60 flex items-center space-x-2">
                      <History className="w-3.5 h-3.5 text-accent-blue shrink-0" />
                      <div className="truncate">
                        <p className="text-[10px] text-content-muted uppercase">History</p>
                        <p className="text-content font-semibold">{profile.historyCount || 0}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center space-x-2 mt-2">
                  <button
                    onClick={() => onLaunchProfile(profile.id, customUrl.trim() || undefined)}
                    className="flex-1 flex items-center justify-center space-x-2 py-2 bg-accent-blue hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-colors shadow-xs"
                  >
                    <span>{profile.isActive ? 'Resume Session' : 'Launch Browser'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  {profile.isActive && onStopProfile && (
                    <button
                      onClick={async () => {
                        await onStopProfile(profile.id);
                      }}
                      title="Stop Chromium process (Saves all profile data)"
                      className="px-2.5 py-2 bg-surface-200 hover:bg-surface-300 text-amber-700 border border-amber-300 rounded-lg text-xs font-medium transition-colors"
                    >
                      Stop
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Create / Edit Profile Modal */}
      {(isCreateModalOpen || editingProfile) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white border border-border rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-border bg-surface-50 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-content">
                {editingProfile ? 'Edit Profile' : 'Create New Browser Profile'}
              </h3>
              <button
                onClick={() => {
                  setIsCreateModalOpen(false);
                  setEditingProfile(null);
                }}
                className="text-content-muted hover:text-content"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={editingProfile ? handleUpdateSubmit : handleCreateSubmit}
              className="p-5 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-content-secondary mb-1.5">
                  Profile Name
                </label>
                <input
                  type="text"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  placeholder="e.g. Work, Research, Personal..."
                  autoFocus
                  required
                  className="w-full bg-surface-50 border border-border rounded-lg p-2.5 text-xs text-content focus:outline-none focus:border-accent-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-content-secondary mb-1.5">
                  Avatar Color
                </label>
                <div className="flex items-center space-x-2">
                  {COLOR_OPTIONS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      style={{ backgroundColor: color }}
                      className={`w-7 h-7 rounded-full border-2 transition-all ${
                        selectedColor === color
                          ? 'border-content scale-110 shadow-xs'
                          : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateModalOpen(false);
                    setEditingProfile(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-content-secondary hover:bg-surface-100 rounded-md transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newProfileName.trim()}
                  className="px-4 py-1.5 bg-accent-blue hover:bg-blue-700 disabled:bg-surface-200 disabled:text-content-muted text-white text-xs font-medium rounded-md transition-colors shadow-xs"
                >
                  {editingProfile ? 'Save Changes' : 'Create Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-border py-5 text-center text-xs text-content-muted">
        <p>Browserrata • Persistent Cloud Browser Profiles</p>
      </footer>
    </div>
  );
}
