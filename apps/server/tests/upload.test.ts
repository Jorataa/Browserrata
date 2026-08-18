import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs/promises';
import path from 'path';
import { FileUploadManager } from '../src/storage/FileUploadManager.js';
import { BrowserSession } from '../src/session/BrowserSession.js';

describe('Secure File Upload & Image Transfer', () => {
  const testUploadDir = path.resolve(process.cwd(), 'data', 'test_uploads');
  const uploadManager = new FileUploadManager(testUploadDir);

  before(async () => {
    await uploadManager.initialize();
  });

  after(async () => {
    await fs.rm(testUploadDir, { recursive: true, force: true }).catch(() => {});
  });

  it('should sanitize unsafe filenames and prevent path traversal', () => {
    const maliciousName = '../../../etc/passwd.png';
    const sanitized = uploadManager.sanitizeFilename(maliciousName);

    assert(!sanitized.includes('..'));
    assert(!sanitized.includes('/'));
    assert(!sanitized.includes('\\'));
    assert(sanitized.endsWith('.png'));
  });

  it('should reject disallowed executable file extensions', () => {
    const forbidden = ['script.sh', 'virus.exe', 'payload.js', 'malware.bat', 'binary.elf'];

    for (const name of forbidden) {
      assert.throws(
        () => uploadManager.sanitizeFilename(name),
        /not allowed for security reasons/
      );
    }
  });

  it('should reject files exceeding 25 MB size limit', async () => {
    const oversizedBuffer = Buffer.alloc(26 * 1024 * 1024);
    await assert.rejects(
      () => uploadManager.saveUploadedFile('test-session-1', 'big.jpg', oversizedBuffer),
      /exceeds maximum allowed size/
    );
  });

  it('should save file in isolated per-session directory and clean up on demand', async () => {
    const sessionId = 'session_safe_iso_123';
    const sampleBuffer = Buffer.from('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'utf-8');

    const result = await uploadManager.saveUploadedFile(sessionId, 'photo.png', sampleBuffer, 'image/png');

    assert.strictEqual(result.size, sampleBuffer.length);
    assert(result.filePath.includes(sessionId));

    // Verify file exists
    const fileExists = await fs.stat(result.filePath).then(() => true).catch(() => false);
    assert.strictEqual(fileExists, true);

    // Clean up file
    await uploadManager.cleanupFile(result.filePath);
    const existsAfter = await fs.stat(result.filePath).then(() => true).catch(() => false);
    assert.strictEqual(existsAfter, false);

    // Clean up session directory
    await uploadManager.cleanupSessionUploads(sessionId);
  });

  it('should inject uploaded image into remote browser page file chooser / file input', async () => {
    const session = new BrowserSession({
      sessionId: 'test_upload_browser_session',
      viewport: { width: 800, height: 600 },
    });

    let fileChooserFired = false;
    session.setCallbacks({
      onFileChooserRequested: () => {
        fileChooserFired = true;
      },
    });

    await session.initialize();

    // Set page content with a standard HTML file input
    const page = (session as any).page;
    assert(page, 'Page should be initialized');

    await page.setContent(`
      <!DOCTYPE html>
      <html>
        <body>
          <h2>Image Upload Test</h2>
          <input id="myFileInput" type="file" accept="image/*" />
          <div id="result">No file</div>
          <script>
            document.getElementById('myFileInput').addEventListener('change', (e) => {
              const file = e.target.files[0];
              if (file) {
                document.getElementById('result').innerText = 'Uploaded: ' + file.name + ' (' + file.size + ' bytes)';
              }
            });
          </script>
        </body>
      </html>
    `);

    // Create a 1x1 test PNG buffer
    const testPngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );

    // Simulate file upload injection
    const uploaded = await session.handleFileUpload([
      {
        originalName: 'test-avatar.png',
        buffer: testPngBuffer,
        mimeType: 'image/png',
      },
    ]);

    assert.strictEqual(uploaded.length, 1);
    assert.strictEqual(uploaded[0].name, 'test-avatar.png');

    // Verify the page DOM received the file
    const resultText = await page.$eval('#result', (el: any) => el.innerText);
    assert(
      resultText.includes('Uploaded:'),
      `Expected result to show uploaded file, got: ${resultText}`
    );

    await session.destroy();
  });
});
