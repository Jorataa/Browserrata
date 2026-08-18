import { describe, it } from 'node:test';
import assert from 'node:assert';
import { normalizeUrl, validateTargetUrl, isPrivateAddress } from '@browserrata/shared';

describe('URL Normalization & Validation', () => {
  it('should add https scheme if missing', () => {
    assert.strictEqual(normalizeUrl('example.com'), 'https://example.com');
    assert.strictEqual(normalizeUrl('news.ycombinator.com'), 'https://news.ycombinator.com');
  });

  it('should preserve existing http/https protocols', () => {
    assert.strictEqual(normalizeUrl('http://example.com'), 'http://example.com');
    assert.strictEqual(normalizeUrl('https://example.com/test'), 'https://example.com/test');
  });

  it('should detect private and loopback addresses', () => {
    assert.strictEqual(isPrivateAddress('localhost'), true);
    assert.strictEqual(isPrivateAddress('127.0.0.1'), true);
    assert.strictEqual(isPrivateAddress('10.0.0.1'), true);
    assert.strictEqual(isPrivateAddress('192.168.1.1'), true);
    assert.strictEqual(isPrivateAddress('172.16.0.1'), true);
    assert.strictEqual(isPrivateAddress('169.254.169.254'), true);
    assert.strictEqual(isPrivateAddress('example.com'), false);
    assert.strictEqual(isPrivateAddress('google.com'), false);
  });

  it('should reject invalid or blocked URLs when private networks are forbidden', () => {
    const localhostResult = validateTargetUrl('http://localhost:3000', {
      allowPrivateNetworks: false,
    });
    assert.strictEqual(localhostResult.isValid, false);
    assert.match(localhostResult.error || '', /blocked for security/i);

    const metadataResult = validateTargetUrl('http://169.254.169.254/latest/meta-data', {
      allowPrivateNetworks: false,
    });
    assert.strictEqual(metadataResult.isValid, false);

    const fileResult = validateTargetUrl('file:///etc/passwd');
    assert.strictEqual(fileResult.isValid, false);
    assert.match(fileResult.error || '', /unsupported protocol/i);
  });

  it('should accept valid public URLs', () => {
    const validResult = validateTargetUrl('https://news.ycombinator.com', {
      allowPrivateNetworks: false,
    });
    assert.strictEqual(validResult.isValid, true);
    assert.strictEqual(validResult.normalizedUrl, 'https://news.ycombinator.com/');
  });
});
