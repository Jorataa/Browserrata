import { Bookmark, BrowserProfile, HistoryEntry } from '@browserrata/shared';

export interface IProfileStorage {
  initialize(): Promise<void>;
  createProfile(name: string, color?: string): Promise<BrowserProfile>;
  getProfile(profileId: string): Promise<BrowserProfile | null>;
  listProfiles(): Promise<BrowserProfile[]>;
  updateProfile(
    profileId: string,
    updates: Partial<Pick<BrowserProfile, 'name' | 'color' | 'lastUsedAt' | 'lastUrl'>>
  ): Promise<BrowserProfile | null>;
  deleteProfile(profileId: string): Promise<boolean>;
  getProfileDataDir(profileId: string): string;

  // Bookmarks
  getBookmarks(profileId: string): Promise<Bookmark[]>;
  addBookmark(
    profileId: string,
    bookmark: { title: string; url: string; favicon?: string }
  ): Promise<Bookmark>;
  deleteBookmark(profileId: string, bookmarkId: string): Promise<boolean>;
  isBookmarked(profileId: string, url: string): Promise<boolean>;

  // History
  getHistory(profileId: string, limit?: number): Promise<HistoryEntry[]>;
  addHistoryEntry(
    profileId: string,
    entry: { title: string; url: string }
  ): Promise<HistoryEntry>;
  clearHistory(profileId: string): Promise<boolean>;
}
