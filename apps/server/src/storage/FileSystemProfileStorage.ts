import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { Bookmark, BrowserProfile, HistoryEntry } from '@browserrata/shared';
import { IProfileStorage } from './IProfileStorage.js';
import { logger } from '../logger.js';

export class FileSystemProfileStorage implements IProfileStorage {
  private baseDir: string;
  private isInitialized = false;

  constructor(baseDir?: string) {
    if (baseDir) {
      this.baseDir = baseDir;
    } else if (process.env.DATA_DIR) {
      this.baseDir = path.resolve(process.env.DATA_DIR, 'profiles');
    } else {
      this.baseDir = path.resolve(process.cwd(), 'data', 'profiles');
    }
  }

  public async initialize(): Promise<void> {
    if (this.isInitialized) return;
    await fs.mkdir(this.baseDir, { recursive: true });

    // Check if any profiles exist; if none, create a default "Personal Profile"
    const existing = await this.listProfiles();
    if (existing.length === 0) {
      logger.info('No existing profiles found. Creating default "Personal Profile"...');
      await this.createProfile('Personal Profile', '#2563eb');
    }

    this.isInitialized = true;
    logger.info('FileSystemProfileStorage initialized at', { path: this.baseDir });
  }

  private getProfileDirPath(profileId: string): string {
    // Sanitize ID to prevent path traversal
    const safeId = profileId.replace(/[^a-zA-Z0-9_-]/g, '');
    return path.join(this.baseDir, safeId);
  }

  private getMetaPath(profileId: string): string {
    return path.join(this.getProfileDirPath(profileId), 'meta.json');
  }

  private getBookmarksPath(profileId: string): string {
    return path.join(this.getProfileDirPath(profileId), 'bookmarks.json');
  }

  private getHistoryPath(profileId: string): string {
    return path.join(this.getProfileDirPath(profileId), 'history.json');
  }

  public getProfileDataDir(profileId: string): string {
    return path.join(this.getProfileDirPath(profileId), 'userData');
  }

  private async readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
    try {
      const data = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(data) as T;
    } catch {
      return fallback;
    }
  }

  private async writeJsonFile<T>(filePath: string, data: T): Promise<void> {
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  public async createProfile(name: string, color = '#2563eb'): Promise<BrowserProfile> {
    const id = crypto.randomUUID();
    const now = Date.now();

    const profile: BrowserProfile = {
      id,
      name: name.trim() || 'New Profile',
      color,
      createdAt: now,
      updatedAt: now,
      lastUsedAt: now,
      historyCount: 0,
      bookmarkCount: 0,
    };

    const profileDir = this.getProfileDirPath(id);
    const userDataDir = this.getProfileDataDir(id);

    await fs.mkdir(profileDir, { recursive: true });
    await fs.mkdir(userDataDir, { recursive: true });

    await this.writeJsonFile(this.getMetaPath(id), profile);
    await this.writeJsonFile(this.getBookmarksPath(id), []);
    await this.writeJsonFile(this.getHistoryPath(id), []);

    logger.info('Created new browser profile', { profileId: id, name: profile.name });
    return profile;
  }

  public async getProfile(profileId: string): Promise<BrowserProfile | null> {
    const meta = await this.readJsonFile<BrowserProfile | null>(this.getMetaPath(profileId), null);
    if (!meta) return null;

    const bookmarks = await this.getBookmarks(profileId);
    const history = await this.getHistory(profileId);

    return {
      ...meta,
      bookmarkCount: bookmarks.length,
      historyCount: history.length,
    };
  }

  public async listProfiles(): Promise<BrowserProfile[]> {
    try {
      const entries = await fs.readdir(this.baseDir, { withFileTypes: true });
      const promises = entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => this.getProfile(entry.name));

      const results = await Promise.all(promises);
      const profiles = results.filter((profile): profile is BrowserProfile => profile !== null);

      // Sort by lastUsedAt descending
      return profiles.sort((a, b) => b.lastUsedAt - a.lastUsedAt);
    } catch {
      return [];
    }
  }

  public async updateProfile(
    profileId: string,
    updates: Partial<Pick<BrowserProfile, 'name' | 'color' | 'lastUsedAt' | 'lastUrl'>>
  ): Promise<BrowserProfile | null> {
    const profile = await this.getProfile(profileId);
    if (!profile) return null;

    const updated: BrowserProfile = {
      ...profile,
      name: updates.name !== undefined ? updates.name.trim() : profile.name,
      color: updates.color !== undefined ? updates.color : profile.color,
      lastUsedAt: updates.lastUsedAt !== undefined ? updates.lastUsedAt : profile.lastUsedAt,
      lastUrl: updates.lastUrl !== undefined ? updates.lastUrl : profile.lastUrl,
      updatedAt: Date.now(),
    };

    await this.writeJsonFile(this.getMetaPath(profileId), {
      id: updated.id,
      name: updated.name,
      color: updated.color,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
      lastUsedAt: updated.lastUsedAt,
      lastUrl: updated.lastUrl,
    });

    return updated;
  }

  public async deleteProfile(profileId: string): Promise<boolean> {
    const profileDir = this.getProfileDirPath(profileId);
    try {
      await fs.rm(profileDir, { recursive: true, force: true });
      logger.info('Deleted browser profile and persistent storage', { profileId });
      return true;
    } catch (err) {
      logger.error('Failed to delete profile directory', err, { profileId });
      return false;
    }
  }

  // Bookmarks
  public async getBookmarks(profileId: string): Promise<Bookmark[]> {
    return this.readJsonFile<Bookmark[]>(this.getBookmarksPath(profileId), []);
  }

  public async addBookmark(
    profileId: string,
    bookmark: { title: string; url: string; favicon?: string }
  ): Promise<Bookmark> {
    const bookmarks = await this.getBookmarks(profileId);
    const existingIndex = bookmarks.findIndex((b) => b.url === bookmark.url);

    if (existingIndex >= 0) {
      // Update existing
      bookmarks[existingIndex].title = bookmark.title || bookmarks[existingIndex].title;
      bookmarks[existingIndex].favicon = bookmark.favicon || bookmarks[existingIndex].favicon;
      await this.writeJsonFile(this.getBookmarksPath(profileId), bookmarks);
      return bookmarks[existingIndex];
    }

    const newBookmark: Bookmark = {
      id: crypto.randomUUID(),
      profileId,
      title: bookmark.title || bookmark.url,
      url: bookmark.url,
      createdAt: Date.now(),
      favicon: bookmark.favicon,
    };

    bookmarks.unshift(newBookmark);
    await this.writeJsonFile(this.getBookmarksPath(profileId), bookmarks);
    logger.info('Bookmark added', { profileId, url: bookmark.url });
    return newBookmark;
  }

  public async deleteBookmark(profileId: string, bookmarkId: string): Promise<boolean> {
    const bookmarks = await this.getBookmarks(profileId);
    const filtered = bookmarks.filter((b) => b.id !== bookmarkId && b.url !== bookmarkId);

    if (filtered.length !== bookmarks.length) {
      await this.writeJsonFile(this.getBookmarksPath(profileId), filtered);
      logger.info('Bookmark removed', { profileId, bookmarkId });
      return true;
    }
    return false;
  }

  public async isBookmarked(profileId: string, url: string): Promise<boolean> {
    const bookmarks = await this.getBookmarks(profileId);
    return bookmarks.some((b) => b.url === url || b.url === `${url}/` || `${b.url}/` === url);
  }

  // History
  public async getHistory(profileId: string, limit = 500): Promise<HistoryEntry[]> {
    const history = await this.readJsonFile<HistoryEntry[]>(this.getHistoryPath(profileId), []);
    return history.slice(0, limit);
  }

  public async addHistoryEntry(
    profileId: string,
    entry: { title: string; url: string }
  ): Promise<HistoryEntry> {
    if (!entry.url || entry.url === 'about:blank') {
      return { id: '', profileId, title: '', url: '', timestamp: 0 };
    }

    const history = await this.getHistory(profileId, 1000);

    // Don't add duplicate consecutive entry for same url
    if (history.length > 0 && history[0].url === entry.url) {
      history[0].title = entry.title || history[0].title;
      history[0].timestamp = Date.now();
      await this.writeJsonFile(this.getHistoryPath(profileId), history.slice(0, 500));
      return history[0];
    }

    const newEntry: HistoryEntry = {
      id: crypto.randomUUID(),
      profileId,
      title: entry.title || entry.url,
      url: entry.url,
      timestamp: Date.now(),
    };

    history.unshift(newEntry);
    await this.writeJsonFile(this.getHistoryPath(profileId), history.slice(0, 500));
    await this.updateProfile(profileId, { lastUsedAt: Date.now() });

    return newEntry;
  }

  public async clearHistory(profileId: string): Promise<boolean> {
    await this.writeJsonFile(this.getHistoryPath(profileId), []);
    logger.info('Cleared history for profile', { profileId });
    return true;
  }
}

export const profileStorage = new FileSystemProfileStorage();
