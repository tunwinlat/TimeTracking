import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import { encrypt, decrypt, isEncrypted } from './encryption';

describe('Encryption Utilities', () => {
  let originalKey: string | undefined;

  beforeEach(() => {
    // Backup the key before each test
    originalKey = process.env.ENCRYPTION_KEY;
  });

  afterEach(() => {
    // Restore the key after each test
    if (originalKey === undefined) {
      delete process.env.ENCRYPTION_KEY;
    } else {
      process.env.ENCRYPTION_KEY = originalKey;
    }
  });

  describe('encrypt', () => {
    it('throws an error if ENCRYPTION_KEY is not set', () => {
      // Mock ENCRYPTION_KEY as undefined
      delete process.env.ENCRYPTION_KEY;

      expect(() => encrypt('test string')).toThrow('ENCRYPTION_KEY environment variable is not set');
    });

    it('encrypts a string and returns it in the correct format', () => {
      // Ensure we have a key set for this test
      process.env.ENCRYPTION_KEY = 'a'.repeat(64); // Valid 64 char hex string

      const text = 'test string';
      const result = encrypt(text);

      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
      expect(result.split(':').length).toBe(3); // Should have iv, authTag, and encryptedData
      expect(result).not.toBe(text);
    });

    it('returns empty string if falsy text is provided', () => {
      expect(encrypt('')).toBe('');
    });
  });

  describe('decrypt', () => {
    it('decrypts an encrypted string back to the original text', () => {
      process.env.ENCRYPTION_KEY = 'a'.repeat(64);

      const originalText = 'secret message';
      const encryptedData = encrypt(originalText);
      const decryptedText = decrypt(encryptedData);

      expect(decryptedText).toBe(originalText);
    });

    it('returns original text if it is not encrypted format', () => {
      const text = 'not encrypted text';
      const result = decrypt(text);
      expect(result).toBe(text);
    });

    it('returns empty string if falsy data is provided', () => {
      expect(decrypt('')).toBe('');
    });

    it('throws error if encrypted data format is invalid', () => {
      process.env.ENCRYPTION_KEY = 'a'.repeat(64);
      expect(() => decrypt('part1:part2')).toThrow('Invalid encrypted data format');
    });
  });

  describe('isEncrypted', () => {
    it('returns true for correctly formatted encrypted strings', () => {
      process.env.ENCRYPTION_KEY = 'a'.repeat(64);
      const encryptedData = encrypt('test');
      expect(isEncrypted(encryptedData)).toBe(true);
    });

    it('returns false for incorrectly formatted strings', () => {
      expect(isEncrypted('just a string')).toBe(false);
      expect(isEncrypted('part1:part2')).toBe(false);
    });

    it('returns false for empty string', () => {
      expect(isEncrypted('')).toBe(false);
    });
  });
});
