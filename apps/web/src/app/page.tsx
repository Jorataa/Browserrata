'use client';

import React, { useState, useCallback } from 'react';
import { LandingHero } from '../components/LandingHero';
import { ProfilesView } from '../components/ProfilesView';
import { SessionWorkspace } from '../components/SessionWorkspace';
import { ServerSettingsModal } from '../components/ServerSettingsModal';
import { useProfiles } from '../hooks/useProfiles';

type AppView = 'landing' | 'profiles' | 'session';

export default function HomePage() {
  const [view, setView] = useState<AppView>('landing');
  const [sessionProfileId, setSessionProfileId] = useState<string | undefined>();
  const [sessionUrl, setSessionUrl] = useState<string | undefined>();
  const [isServerSettingsOpen, setIsServerSettingsOpen] = useState(false);

  const {
    profiles,
    isLoading: profilesLoading,
    createProfile,
    updateProfile,
    deleteProfile,
    stopProfile,
    refreshProfiles,
  } = useProfiles();

  const handleLaunch = useCallback((url: string) => {
    setSessionUrl(url || undefined);
    setSessionProfileId(undefined);
    setView('session');
  }, []);

  const handleLaunchProfile = useCallback((profileId: string, initialUrl?: string) => {
    setSessionProfileId(profileId);
    setSessionUrl(initialUrl);
    setView('session');
  }, []);

  const handleExitSession = useCallback(() => {
    setView('landing');
    setSessionProfileId(undefined);
    setSessionUrl(undefined);
    refreshProfiles();
  }, [refreshProfiles]);

  return (
    <>
      {view === 'session' && (
        <SessionWorkspace
          profileId={sessionProfileId}
          initialUrl={sessionUrl}
          onExit={handleExitSession}
        />
      )}

      {view === 'profiles' && (
        <ProfilesView
          profiles={profiles}
          isLoading={profilesLoading}
          onLaunchProfile={handleLaunchProfile}
          onStopProfile={stopProfile}
          onCreateProfile={createProfile}
          onUpdateProfile={updateProfile}
          onDeleteProfile={deleteProfile}
          onBackToLanding={() => setView('landing')}
          onOpenServerSettings={() => setIsServerSettingsOpen(true)}
        />
      )}

      {view === 'landing' && (
        <LandingHero
          onLaunch={handleLaunch}
          onOpenProfiles={() => setView('profiles')}
          onOpenServerSettings={() => setIsServerSettingsOpen(true)}
        />
      )}

      <ServerSettingsModal
        isOpen={isServerSettingsOpen}
        onClose={() => setIsServerSettingsOpen(false)}
        onEndpointChanged={refreshProfiles}
      />
    </>
  );
}
