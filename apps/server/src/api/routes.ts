import { Router } from 'express';
import { validateTargetUrl } from '@browserrata/shared';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { sessionManager } from '../session/SessionManager.js';
import { profileStorage } from '../storage/FileSystemProfileStorage.js';

const router = Router();
const startTime = Date.now();

// Health check
router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
    activeSessions: sessionManager.getActiveSessionCount(),
    maxSessions: config.maxSessions,
    version: '2.0.0-persistent',
  });
});

// ==========================================
// Profiles API
// ==========================================

// List all profiles (enriched with active session status)
router.get('/api/profiles', async (_req, res) => {
  try {
    const profiles = await profileStorage.listProfiles();
    const enriched = profiles.map((p) => {
      const activeSession = sessionManager.getSessionByProfileId(p.id);
      return {
        ...p,
        isActive: activeSession !== undefined,
        activeSessionId: activeSession?.sessionId,
      };
    });
    res.json({ total: enriched.length, profiles: enriched });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

// Create new profile
router.post('/api/profiles', async (req, res) => {
  try {
    const { name, color } = req.body || {};
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Profile name is required' });
    }

    const profile = await profileStorage.createProfile(name.trim(), color);
    return res.status(201).json({ success: true, profile });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: message });
  }
});

// Get profile details
router.get('/api/profiles/:id', async (req, res) => {
  try {
    const profile = await profileStorage.getProfile(req.params.id);
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    const activeSession = sessionManager.getSessionByProfileId(profile.id);
    return res.json({
      profile: {
        ...profile,
        isActive: activeSession !== undefined,
        activeSessionId: activeSession?.sessionId,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: message });
  }
});

// Launch or Resume browser session for a profile
router.post('/api/profiles/:id/launch', async (req, res) => {
  try {
    const profile = await profileStorage.getProfile(req.params.id);
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    const { url, viewport } = req.body || {};
    const session = await sessionManager.createSession({
      profileId: profile.id,
      url: url || profile.lastUrl || undefined,
      viewport,
    });

    return res.status(200).json({
      success: true,
      message: 'Browser session running for profile',
      session: session.getSessionInfo(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: message });
  }
});

// Stop browser session for profile (saves all state, keeps profile data intact)
router.post('/api/profiles/:id/stop', async (req, res) => {
  try {
    const stopped = await sessionManager.stopProfileSession(req.params.id, 'user_stopped_browser');
    return res.json({
      success: true,
      wasActive: stopped,
      message: stopped
        ? 'Chromium browser session stopped. All cookies, logins, and storage are saved to persistent profile.'
        : 'No active session was running for this profile (profile is already safely stored on disk).',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: message });
  }
});

// Update / Rename profile
router.patch('/api/profiles/:id', async (req, res) => {
  try {
    const { name, color } = req.body || {};
    const updated = await profileStorage.updateProfile(req.params.id, {
      name: typeof name === 'string' ? name.trim() : undefined,
      color: typeof color === 'string' ? color : undefined,
    });

    if (!updated) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    return res.json({ success: true, profile: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: message });
  }
});

// Delete profile (explicitly deletes profile data only upon request)
router.delete('/api/profiles/:id', async (req, res) => {
  try {
    // Stop any active runtime session first
    await sessionManager.stopProfileSession(req.params.id, 'profile_deletion');

    const success = await profileStorage.deleteProfile(req.params.id);
    if (!success) {
      return res.status(404).json({ error: 'Profile not found or already deleted' });
    }
    return res.json({ success: true, message: 'Profile and persistent data deleted' });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: message });
  }
});

// ==========================================
// Bookmarks API
// ==========================================

// List bookmarks for profile
router.get('/api/profiles/:id/bookmarks', async (req, res) => {
  try {
    const bookmarks = await profileStorage.getBookmarks(req.params.id);
    res.json({ bookmarks });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

// Add bookmark
router.post('/api/profiles/:id/bookmarks', async (req, res) => {
  try {
    const { title, url, favicon } = req.body || {};
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'Valid URL is required' });
    }

    const bookmark = await profileStorage.addBookmark(req.params.id, {
      title: title || url,
      url,
      favicon,
    });
    return res.status(201).json({ success: true, bookmark });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: message });
  }
});

// Delete bookmark
router.delete('/api/profiles/:id/bookmarks/:bookmarkId', async (req, res) => {
  try {
    const success = await profileStorage.deleteBookmark(req.params.id, req.params.bookmarkId);
    if (!success) {
      return res.status(404).json({ error: 'Bookmark not found' });
    }
    return res.json({ success: true, message: 'Bookmark removed' });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: message });
  }
});

// ==========================================
// History API
// ==========================================

// Get history for profile
router.get('/api/profiles/:id/history', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string, 10) || 500;
    const history = await profileStorage.getHistory(req.params.id, limit);
    res.json({ history });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

// Clear history
router.delete('/api/profiles/:id/history', async (req, res) => {
  try {
    await profileStorage.clearHistory(req.params.id);
    res.json({ success: true, message: 'History cleared' });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

// ==========================================
// Sessions API
// ==========================================

// List all active runtime sessions
router.get('/api/sessions', (_req, res) => {
  const sessions = sessionManager.getAllSessions().map((s) => s.getSessionInfo());
  res.json({ total: sessions.length, sessions });
});

// Create a new runtime session
router.post('/api/sessions', async (req, res) => {
  try {
    const { url, viewport, profileId } = req.body || {};

    if (url) {
      const validation = validateTargetUrl(url, {
        allowPrivateNetworks: config.allowPrivateNetworks,
      });
      if (!validation.isValid) {
        return res.status(400).json({ error: validation.error || 'Invalid URL' });
      }
    }

    const session = await sessionManager.createSession({ url, viewport, profileId });
    return res.status(201).json({
      success: true,
      session: session.getSessionInfo(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error('Failed to create session via API', err);
    return res.status(500).json({ error: message });
  }
});

// Get runtime session details
router.get('/api/sessions/:id', (req, res) => {
  const session = sessionManager.getSession(req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'Session not found or expired' });
  }
  return res.json({
    session: session.getSessionInfo(),
    navigation: session.getNavigationState(),
  });
});

// Terminate a runtime session
router.delete('/api/sessions/:id', async (req, res) => {
  const success = await sessionManager.terminateSession(req.params.id, 'api_delete_request');
  if (!success) {
    return res.status(404).json({ error: 'Session not found or already terminated' });
  }
  return res.json({ success: true, message: 'Session terminated' });
});

// Upload and inject files into remote browser session
router.post('/api/sessions/:id/upload', async (req, res) => {
  try {
    const session = sessionManager.getSession(req.params.id);
    if (!session) {
      return res.status(404).json({ error: 'Session not found or expired' });
    }

    const { files } = req.body || {};
    if (!Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ error: 'No files provided in upload payload' });
    }

    const preparedFiles = files.map((f: any) => {
      if (!f.name || !f.data) {
        throw new Error('Each file must contain name and data (base64 string)');
      }
      const buffer = Buffer.from(f.data, 'base64');
      return {
        originalName: String(f.name),
        buffer,
        mimeType: f.type ? String(f.type) : undefined,
      };
    });

    const uploaded = await session.handleFileUpload(preparedFiles);
    return res.json({
      success: true,
      message: `Successfully uploaded ${uploaded.length} file(s) to remote browser`,
      files: uploaded,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error('Failed to handle file upload for session', err, { sessionId: req.params.id });
    return res.status(400).json({ error: message });
  }
});

export { router as apiRouter };
