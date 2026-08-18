export interface ViewportSize {
  width: number;
  height: number;
}

export const DEFAULT_VIEWPORT: ViewportSize = {
  width: 1280,
  height: 800,
};

export const MIN_VIEWPORT: ViewportSize = {
  width: 480,
  height: 320,
};

export const MAX_VIEWPORT: ViewportSize = {
  width: 1920,
  height: 1080,
};

export type SessionStatus =
  | 'initializing'
  | 'ready'
  | 'navigating'
  | 'active'
  | 'idle'
  | 'terminated'
  | 'error';

// Profile, Bookmarks, and History Models
export interface BrowserProfile {
  id: string;
  name: string;
  color?: string;
  createdAt: number;
  updatedAt: number;
  lastUsedAt: number;
  lastUrl?: string;
  historyCount?: number;
  bookmarkCount?: number;
  isActive?: boolean;
  activeSessionId?: string;
}

export interface Bookmark {
  id: string;
  profileId: string;
  title: string;
  url: string;
  createdAt: number;
  favicon?: string;
}

export interface HistoryEntry {
  id: string;
  profileId: string;
  title: string;
  url: string;
  timestamp: number;
}

export interface UploadedFileInfo {
  name: string;
  size: number;
  mimeType: string;
}

export interface SessionInfo {
  sessionId: string;
  profileId?: string;
  profileName?: string;
  url: string;
  title: string;
  status: SessionStatus;
  createdAt: number;
  lastActiveAt: number;
  expiresAt: number;
  viewport: ViewportSize;
  isBookmarked?: boolean;
}

export type NavigationErrorKind =
  | 'invalid_url'
  | 'unreachable'
  | 'connection_refused'
  | 'timeout'
  | 'blocked_embedding'
  | 'blocked_security'
  | 'ssl_error'
  | 'network_error'
  | 'unknown';

export interface NavigationErrorDetails {
  kind: NavigationErrorKind;
  title: string;
  message: string;
  targetUrl: string;
  rawError?: string;
}

export interface NavigationState {
  url: string;
  title: string;
  canGoBack: boolean;
  canGoForward: boolean;
  isLoading: boolean;
  httpStatus?: number;
  error?: string;
  errorDetails?: NavigationErrorDetails;
  isBookmarked?: boolean;
}

// Mouse Event Types
export type MouseEventType =
  | 'mousemove'
  | 'mousedown'
  | 'mouseup'
  | 'click'
  | 'dblclick'
  | 'wheel'
  | 'contextmenu';

export type MouseButton = 'left' | 'right' | 'middle';

export interface MouseEventPayload {
  type: MouseEventType;
  x: number;
  y: number;
  button?: MouseButton;
  buttons?: number;
  deltaX?: number;
  deltaY?: number;
  modifiers?: number;
  clickCount?: number;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
}

// Keyboard Event Types
export type KeyboardEventType = 'keydown' | 'keyup' | 'keypress' | 'type';

export interface KeyboardEventPayload {
  type: KeyboardEventType;
  key: string;
  code?: string;
  text?: string;
  modifiers?: number;
  windowsVirtualKeyCode?: number;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
}

// Screencast Frame Update
export interface ScreenUpdatePayload {
  data: string; // base64-encoded JPEG frame
  format?: string;
  timestamp?: number;
  metadata?: {
    offsetTop: number;
    pageScaleFactor: number;
    deviceWidth: number;
    deviceHeight: number;
    scrollOffsetX: number;
    scrollOffsetY: number;
    timestamp?: number;
  };
  fps?: number;
}

// WebSocket Protocol - Client -> Server Messages
export interface CreateSessionMessage {
  type: 'CREATE_SESSION';
  url?: string;
  viewport?: ViewportSize;
  profileId?: string;
}

export interface ConnectSessionMessage {
  type: 'CONNECT_SESSION';
  sessionId: string;
}

export interface NavigateMessage {
  type: 'NAVIGATE';
  url: string;
}

export interface BackMessage {
  type: 'BACK';
}

export interface ForwardMessage {
  type: 'FORWARD';
}

export interface ReloadMessage {
  type: 'RELOAD';
  ignoreCache?: boolean;
}

export interface MouseEventMessage {
  type: 'MOUSE_EVENT';
  event: MouseEventPayload;
}

export interface KeyboardEventMessage {
  type: 'KEYBOARD_EVENT';
  event: KeyboardEventPayload;
}

export interface SetViewportMessage {
  type: 'SET_VIEWPORT';
  viewport: ViewportSize;
}

export interface RequestFrameMessage {
  type: 'REQUEST_FRAME';
}

export interface ToggleBookmarkMessage {
  type: 'TOGGLE_BOOKMARK';
  title?: string;
}

export interface CancelFileChooserMessage {
  type: 'CANCEL_FILE_CHOOSER';
}

export interface EndSessionMessage {
  type: 'END_SESSION';
  reason?: string;
}

export interface HeartbeatMessage {
  type: 'HEARTBEAT';
  timestamp: number;
}

export interface ResumeProfileMessage {
  type: 'RESUME_PROFILE';
  profileId: string;
  url?: string;
  viewport?: ViewportSize;
}

export interface StopProfileMessage {
  type: 'STOP_PROFILE';
  profileId: string;
}

export type ClientMessage =
  | CreateSessionMessage
  | ConnectSessionMessage
  | ResumeProfileMessage
  | StopProfileMessage
  | NavigateMessage
  | BackMessage
  | ForwardMessage
  | ReloadMessage
  | MouseEventMessage
  | KeyboardEventMessage
  | SetViewportMessage
  | RequestFrameMessage
  | ToggleBookmarkMessage
  | CancelFileChooserMessage
  | EndSessionMessage
  | HeartbeatMessage;

// Server Messages
export interface SessionCreatedMessage {
  type: 'SESSION_CREATED';
  session: SessionInfo;
}

export interface SessionConnectedMessage {
  type: 'SESSION_CONNECTED';
  session: SessionInfo;
  navigation: NavigationState;
  bookmarks?: Bookmark[];
}

export interface NavigationChangedMessage {
  type: 'NAVIGATION_CHANGED';
  navigation: NavigationState;
}

export interface ScreenUpdateMessage {
  type: 'SCREEN_UPDATE';
  frame: ScreenUpdatePayload;
}

export interface BookmarksUpdatedMessage {
  type: 'BOOKMARKS_UPDATED';
  bookmarks: Bookmark[];
  isCurrentBookmarked: boolean;
}

export interface HistoryUpdatedMessage {
  type: 'HISTORY_UPDATED';
  history: HistoryEntry[];
}

export interface FileChooserRequestedMessage {
  type: 'FILE_CHOOSER_REQUESTED';
  multiple: boolean;
  isImageOnly?: boolean;
}

export interface FileUploadProgressMessage {
  type: 'FILE_UPLOAD_PROGRESS';
  status: 'uploading' | 'injecting' | 'completed' | 'error';
  message?: string;
  files?: UploadedFileInfo[];
}

export interface SessionStatsMessage {
  type: 'SESSION_STATS';
  activeSessions: number;
  fps: number;
  rttMs?: number;
  sessionRemainingMs: number;
}

export interface SessionTerminatedMessage {
  type: 'SESSION_TERMINATED';
  sessionId: string;
  reason: string;
}

export interface SessionErrorMessage {
  type: 'SESSION_ERROR';
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface HeartbeatAckMessage {
  type: 'HEARTBEAT_ACK';
  timestamp: number;
  serverTimestamp: number;
}

export type ServerMessage =
  | SessionCreatedMessage
  | SessionConnectedMessage
  | NavigationChangedMessage
  | ScreenUpdateMessage
  | BookmarksUpdatedMessage
  | HistoryUpdatedMessage
  | FileChooserRequestedMessage
  | FileUploadProgressMessage
  | SessionStatsMessage
  | SessionTerminatedMessage
  | SessionErrorMessage
  | HeartbeatAckMessage;

// REST API Request / Response Types
export interface HealthResponse {
  status: 'ok' | 'degraded';
  uptimeSeconds: number;
  activeSessions: number;
  maxSessions: number;
  version: string;
}

export interface CreateSessionRequest {
  url?: string;
  viewport?: ViewportSize;
  profileId?: string;
}

export interface CreateSessionResponse {
  session: SessionInfo;
  wsUrl: string;
}

export interface GetSessionResponse {
  session: SessionInfo;
  navigation: NavigationState;
}

export interface ErrorResponse {
  error: string;
  code: string;
  details?: unknown;
}
