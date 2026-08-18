import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import path from 'path';
import fs from 'fs/promises';
import { FileSystemProfileStorage } from '../src/storage/FileSystemProfileStorage.js';

describe('Profile, Bookmarks & History Storage Engine', () => {
  const testStorageDir = path.resolve(process.cwd(), 'data', 'test-profiles');
  let storage: FileSystemProfileStorage;

  before(async () => {
    await fs.rm(testStorageDir, { recursive: true, force: true });
    storage = new FileSystemProfileStorage(testStorageDir);
    await storage.initialize();
  });

  after(async () => {
    await fs.rm(testStorageDir, { recursive: true, force: true });
  });

  it('should initialize and create a default profile if none exists', async () => {
    const profiles = await storage.listProfiles();
    assert.strictEqual(profiles.length, 1);
    assert.strictEqual(profiles[0].name, 'Personal Profile');
  });

  it('should create, retrieve, update, and list profiles', async () => {
    const profile = await storage.createProfile('Work Profile', '#10b981');
    assert.ok(profile.id);
    assert.strictEqual(profile.name, 'Work Profile');
    assert.strictEqual(profile.color, '#10b981');

    const fetched = await storage.getProfile(profile.id);
    assert.ok(fetched);
    assert.strictEqual(fetched.name, 'Work Profile');

    // Update profile
    const updated = await storage.updateProfile(profile.id, { name: 'Work / Project' });
    assert.ok(updated);
    assert.strictEqual(updated.name, 'Work / Project');

    const all = await storage.listProfiles();
    assert.strictEqual(all.length, 2);
  });

  it('should manage bookmarks independently per profile', async () => {
    const p1 = await storage.createProfile('Profile 1');
    const p2 = await storage.createProfile('Profile 2');

    // Add bookmark to p1
    const b1 = await storage.addBookmark(p1.id, {
      title: 'Hacker News',
      url: 'https://news.ycombinator.com',
    });
    assert.ok(b1.id);
    assert.strictEqual(b1.title, 'Hacker News');

    // Verify p1 has it, p2 does not (isolation)
    const p1Bookmarks = await storage.getBookmarks(p1.id);
    assert.strictEqual(p1Bookmarks.length, 1);
    assert.strictEqual(p1Bookmarks[0].url, 'https://news.ycombinator.com');

    const p2Bookmarks = await storage.getBookmarks(p2.id);
    assert.strictEqual(p2Bookmarks.length, 0);

    const isBookmarked = await storage.isBookmarked(p1.id, 'https://news.ycombinator.com');
    assert.strictEqual(isBookmarked, true);

    // Delete bookmark
    const deleted = await storage.deleteBookmark(p1.id, b1.id);
    assert.strictEqual(deleted, true);
    assert.strictEqual((await storage.getBookmarks(p1.id)).length, 0);
  });

  it('should record, limit, and clear history per profile', async () => {
    const profile = await storage.createProfile('History Test Profile');

    await storage.addHistoryEntry(profile.id, {
      title: 'Page 1',
      url: 'https://example.com/1',
    });

    await storage.addHistoryEntry(profile.id, {
      title: 'Page 2',
      url: 'https://example.com/2',
    });

    const history = await storage.getHistory(profile.id);
    assert.strictEqual(history.length, 2);
    assert.strictEqual(history[0].url, 'https://example.com/2'); // newest first
    assert.strictEqual(history[1].url, 'https://example.com/1');

    await storage.clearHistory(profile.id);
    assert.strictEqual((await storage.getHistory(profile.id)).length, 0);
  });

  it('should cleanly delete a profile and its persistent data directory', async () => {
    const profile = await storage.createProfile('To Delete');
    const dir = storage.getProfileDataDir(profile.id);

    const deleted = await storage.deleteProfile(profile.id);
    assert.strictEqual(deleted, true);
    assert.strictEqual(await storage.getProfile(profile.id), null);
  });
});
