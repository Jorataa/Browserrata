'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bookmark, BrowserProfile, HistoryEntry } from '@browserrata/shared';
import { getApiBaseUrl } from '../lib/wsUrl';

export function useProfiles() {
  const [profiles, setProfiles] = useState<BrowserProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<BrowserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfiles = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/api/profiles`);
      if (!res.ok) throw new Error('Failed to fetch profiles');
      const data = await res.json();
      setProfiles(data.profiles || []);
      if (data.profiles?.length > 0 && !activeProfile) {
        setActiveProfile(data.profiles[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  }, [activeProfile]);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const createProfile = async (name: string, color = '#2563eb'): Promise<BrowserProfile> => {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/api/profiles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, color }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to create profile');
    }

    const data = await res.json();
    await fetchProfiles();
    return data.profile;
  };

  const updateProfile = async (
    profileId: string,
    updates: { name?: string; color?: string }
  ): Promise<BrowserProfile> => {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/api/profiles/${profileId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to update profile');
    }

    const data = await res.json();
    await fetchProfiles();
    return data.profile;
  };

  const deleteProfile = async (profileId: string): Promise<boolean> => {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/api/profiles/${profileId}`, {
      method: 'DELETE',
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to delete profile');
    }

    await fetchProfiles();
    return true;
  };

  const fetchBookmarks = async (profileId: string): Promise<Bookmark[]> => {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/api/profiles/${profileId}/bookmarks`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.bookmarks || [];
  };

  const fetchHistory = async (profileId: string, limit = 100): Promise<HistoryEntry[]> => {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/api/profiles/${profileId}/history?limit=${limit}`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.history || [];
  };

  const clearHistory = async (profileId: string): Promise<boolean> => {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/api/profiles/${profileId}/history`, {
      method: 'DELETE',
    });
    return res.ok;
  };

  const launchProfile = async (
    profileId: string,
    url?: string
  ): Promise<{ success: boolean; session?: any }> => {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/api/profiles/${profileId}/launch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to launch browser profile');
    }
    const data = await res.json();
    await fetchProfiles();
    return data;
  };

  const stopProfile = async (
    profileId: string
  ): Promise<{ success: boolean; message: string }> => {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/api/profiles/${profileId}/stop`, {
      method: 'POST',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to stop browser profile');
    }
    const data = await res.json();
    await fetchProfiles();
    return data;
  };

  return {
    profiles,
    activeProfile,
    setActiveProfile,
    isLoading,
    error,
    refreshProfiles: fetchProfiles,
    createProfile,
    updateProfile,
    deleteProfile,
    launchProfile,
    stopProfile,
    fetchBookmarks,
    fetchHistory,
    clearHistory,
  };
}
