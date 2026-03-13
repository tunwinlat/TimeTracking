import { describe, expect, test, beforeEach, afterEach } from "bun:test";

describe("encryption utilities", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    // Reset process.env before each test
    process.env = { ...originalEnv };
    // Clear module cache to force re-evaluation of top-level ENCRYPTION_KEY
    delete require.cache[require.resolve("./encryption")];
  });

  afterEach(() => {
    // Restore process.env after each test
    process.env = originalEnv;
  });

  describe("getEncryptionKey", () => {
    test("throws if ENCRYPTION_KEY is missing", () => {
      delete process.env.ENCRYPTION_KEY;
      const { encrypt, decrypt } = require("./encryption");
      expect(() => encrypt("test")).toThrow("ENCRYPTION_KEY environment variable is not set");
      expect(() => decrypt("a:b:c")).toThrow("ENCRYPTION_KEY environment variable is not set");
    });
  });

  describe("encrypt and decrypt", () => {
    test("works with 64-character hex key", () => {
      // 64 char hex string = 32 bytes
      const hexKey = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
      process.env.ENCRYPTION_KEY = hexKey;
      const { encrypt, decrypt, isEncrypted } = require("./encryption");

      const plaintext = "Hello World! 123";
      const encrypted = encrypt(plaintext);

      expect(encrypted).not.toBe(plaintext);
      expect(isEncrypted(encrypted)).toBe(true);

      const decrypted = decrypt(encrypted);
      expect(decrypted).toBe(plaintext);
    });

    test("works with shorter key (hashed to 32 bytes)", () => {
      process.env.ENCRYPTION_KEY = "my-secret-key";
      const { encrypt, decrypt, isEncrypted } = require("./encryption");

      const plaintext = "Super secret data!";
      const encrypted = encrypt(plaintext);

      expect(encrypted).not.toBe(plaintext);
      expect(isEncrypted(encrypted)).toBe(true);

      const decrypted = decrypt(encrypted);
      expect(decrypted).toBe(plaintext);
    });

    test("returns empty string as-is for encrypt", () => {
      process.env.ENCRYPTION_KEY = "key";
      const { encrypt } = require("./encryption");
      expect(encrypt("")).toBe("");
      expect(encrypt(null as any)).toBe(null as any);
      expect(encrypt(undefined as any)).toBe(undefined as any);
    });

    test("returns empty string as-is for decrypt", () => {
      process.env.ENCRYPTION_KEY = "key";
      const { decrypt } = require("./encryption");
      expect(decrypt("")).toBe("");
      expect(decrypt(null as any)).toBe(null as any);
      expect(decrypt(undefined as any)).toBe(undefined as any);
    });

    test("decrypt handles unencrypted data (migration fallback)", () => {
      process.env.ENCRYPTION_KEY = "key";
      const { decrypt } = require("./encryption");
      const plainData = "not-encrypted-data";
      // Doesn't contain ':'
      expect(decrypt(plainData)).toBe(plainData);
    });

    test("decrypt throws on invalid format", () => {
      process.env.ENCRYPTION_KEY = "key";
      const { decrypt } = require("./encryption");
      const invalidEncrypted = "invalid:format";
      expect(() => decrypt(invalidEncrypted)).toThrow("Invalid encrypted data format");
    });

    test("decrypt throws on tampered data", () => {
      process.env.ENCRYPTION_KEY = "key";
      const { encrypt, decrypt } = require("./encryption");
      const encrypted = encrypt("Secret Message");

      const parts = encrypted.split(":");
      // Modify the auth tag slightly
      const originalAuthTag = parts[1];
      // Flip the last character (hex: 0-9, a-f)
      const lastChar = originalAuthTag[originalAuthTag.length - 1];
      const newChar = lastChar === "0" ? "1" : "0";
      parts[1] = originalAuthTag.slice(0, -1) + newChar;

      const tampered = parts.join(":");

      // Node crypto throws an error like "Unsupported state or unable to authenticate data"
      expect(() => decrypt(tampered)).toThrow();
    });
  });

  describe("isEncrypted", () => {
    test("returns true for valid encrypted format", () => {
      const { isEncrypted } = require("./encryption");
      expect(isEncrypted("iv:authTag:encryptedData")).toBe(true);
    });

    test("returns false for invalid formats", () => {
      const { isEncrypted } = require("./encryption");
      expect(isEncrypted("not-encrypted")).toBe(false);
      expect(isEncrypted("only:one-colon")).toBe(false);
      expect(isEncrypted("too:many:colons:here")).toBe(false);
      expect(isEncrypted("")).toBe(false);
      expect(isEncrypted(null as any)).toBe(false);
      expect(isEncrypted(undefined as any)).toBe(false);
    });
  });
});