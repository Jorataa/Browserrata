import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { logger } from '../logger.js';

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

const DISALLOWED_EXTENSIONS = new Set([
  '.sh',
  '.bash',
  '.zsh',
  '.exe',
  '.bat',
  '.cmd',
  '.com',
  '.vbs',
  '.vbe',
  '.js',
  '.mjs',
  '.cjs',
  '.wsf',
  '.wsh',
  '.msc',
  '.msi',
  '.msp',
  '.elf',
  '.bin',
  '.jar',
  '.py',
  '.pl',
  '.php',
  '.rb',
  '.ps1',
  '.dll',
  '.so',
  '.dylib',
]);

export class FileUploadManager {
  private baseDir: string;

  constructor(baseDir?: string) {
    if (baseDir) {
      this.baseDir = baseDir;
    } else if (process.env.DATA_DIR) {
      this.baseDir = path.resolve(process.env.DATA_DIR, 'uploads');
    } else {
      this.baseDir = path.resolve(process.cwd(), 'data', 'uploads');
    }
  }

  public async initialize(): Promise<void> {
    await fs.mkdir(this.baseDir, { recursive: true, mode: 0o700 });
  }

  private getSessionDir(sessionId: string): string {
    const safeSessionId = sessionId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeSessionId) throw new Error('Invalid session ID');
    return path.join(this.baseDir, safeSessionId);
  }

  public sanitizeFilename(originalName: string): string {
    const base = path.basename(originalName || 'upload.dat');
    const ext = path.extname(base).toLowerCase();

    if (DISALLOWED_EXTENSIONS.has(ext)) {
      throw new Error(`File extension '${ext}' is not allowed for security reasons.`);
    }

    // Strip unsafe characters
    const cleanBase = base
      .replace(/[\x00-\x1f\x7f]/g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 120);

    const randomPrefix = crypto.randomBytes(4).toString('hex');
    return `${randomPrefix}_${cleanBase || 'upload.dat'}`;
  }

  public async saveUploadedFile(
    sessionId: string,
    originalName: string,
    buffer: Buffer,
    mimeType?: string
  ): Promise<{ filePath: string; sanitizedName: string; size: number }> {
    if (buffer.length > MAX_FILE_SIZE_BYTES) {
      throw new Error(
        `File size (${(buffer.length / (1024 * 1024)).toFixed(1)} MB) exceeds maximum allowed size of 25 MB`
      );
    }

    const sessionDir = this.getSessionDir(sessionId);
    await fs.mkdir(sessionDir, { recursive: true, mode: 0o700 });

    const sanitizedName = this.sanitizeFilename(originalName);
    const targetPath = path.join(sessionDir, sanitizedName);

    // Verify path does not escape sessionDir
    if (!targetPath.startsWith(sessionDir)) {
      throw new Error('Path traversal attempt detected');
    }

    await fs.writeFile(targetPath, buffer, { mode: 0o600 });
    logger.info('Saved temporary upload for browser session', {
      sessionId,
      sanitizedName,
      size: buffer.length,
      mimeType,
    });

    return {
      filePath: targetPath,
      sanitizedName,
      size: buffer.length,
    };
  }

  public async cleanupFile(filePath: string): Promise<void> {
    try {
      if (filePath && filePath.startsWith(this.baseDir)) {
        await fs.unlink(filePath);
      }
    } catch {
      // Ignored
    }
  }

  public async cleanupSessionUploads(sessionId: string): Promise<void> {
    try {
      const sessionDir = this.getSessionDir(sessionId);
      await fs.rm(sessionDir, { recursive: true, force: true });
      logger.info('Cleaned up temporary upload directory for session', { sessionId });
    } catch (err) {
      logger.error('Error cleaning up session uploads', err, { sessionId });
    }
  }
}

export const fileUploadManager = new FileUploadManager();
