import { expect, test, describe, beforeAll, afterAll } from "bun:test";
import { encrypt, decrypt, isEncrypted } from "./encryption";

describe("Encryption utilities", () => {
  const originalEnv = process.env.ENCRYPTION_KEY;

  beforeAll(() => {
    // Set a default encryption key for testing
    process.env.ENCRYPTION_KEY = "test-secret-key-that-is-long-enough";
  });

  afterAll(() => {
    // Restore the original environment variable
    if (originalEnv !== undefined) {
      process.env.ENCRYPTION_KEY = originalEnv;
    } else {
      delete process.env.ENCRYPTION_KEY;
    }
  });

  describe("decrypt()", () => {
    test("successfully decrypts output from encrypt()", () => {
      const originalText = "hello world secret message";
      const encryptedData = encrypt(originalText);

      expect(encryptedData).not.toBe(originalText);
      expect(decrypt(encryptedData)).toBe(originalText);
    });

    test("handles empty string input", () => {
      expect(decrypt("")).toBe("");
    });

    test("returns input as-is if unencrypted (no colons) for migration", () => {
      const unencryptedText = "just-plain-text";
      expect(decrypt(unencryptedText)).toBe(unencryptedText);
    });

    test("throws an error for invalid format with colons but not 3 parts", () => {
      const invalidData = "part1:part2";
      expect(() => decrypt(invalidData)).toThrow("Invalid encrypted data format");

      const invalidData4 = "part1:part2:part3:part4";
      expect(() => decrypt(invalidData4)).toThrow("Invalid encrypted data format");
    });

    test("throws an error if ENCRYPTION_KEY is missing", () => {
      const currentKey = process.env.ENCRYPTION_KEY;
      delete process.env.ENCRYPTION_KEY;

      const mockEncrypted = "iv:auth:data";

      try {
        expect(() => decrypt(mockEncrypted)).toThrow("ENCRYPTION_KEY environment variable is not set");
      } finally {
        // Restore key for other tests
        process.env.ENCRYPTION_KEY = currentKey;
      }
    });

    test("throws an error for tampered payload (invalid auth tag)", () => {
      const originalText = "sensitive data";
      const encryptedData = encrypt(originalText);

      // Tamper with the auth tag (middle part)
      const parts = encryptedData.split(':');

      // Modify a character in the auth tag hex
      let authTag = parts[1];
      const lastChar = authTag.charAt(authTag.length - 1);
      const newChar = lastChar === 'a' ? 'b' : 'a';
      authTag = authTag.slice(0, -1) + newChar;

      const tamperedData = `${parts[0]}:${authTag}:${parts[2]}`;

      expect(() => decrypt(tamperedData)).toThrow(); // crypto module will throw an error
    });

    test("works correctly with 64-character hex ENCRYPTION_KEY", () => {
      const currentKey = process.env.ENCRYPTION_KEY;

      // 64-character hex key (32 bytes)
      const hexKey = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
      process.env.ENCRYPTION_KEY = hexKey;

      try {
        const text = "another secret";
        const encrypted = encrypt(text);
        expect(decrypt(encrypted)).toBe(text);
      } finally {
        process.env.ENCRYPTION_KEY = currentKey;
      }
    });
  });

  describe("isEncrypted()", () => {
    test("returns false for empty string", () => {
      expect(isEncrypted("")).toBe(false);
    });

    test("returns false for text without colons", () => {
      expect(isEncrypted("plain text")).toBe(false);
    });

    test("returns false for text with wrong number of colons", () => {
      expect(isEncrypted("part1:part2")).toBe(false);
      expect(isEncrypted("p1:p2:p3:p4")).toBe(false);
    });

    test("returns true for valid format", () => {
      expect(isEncrypted("iv:authTag:encryptedData")).toBe(true);
    });

    test("returns true for actual encrypted data", () => {
      expect(isEncrypted(encrypt("hello"))).toBe(true);
    });
  });
});
