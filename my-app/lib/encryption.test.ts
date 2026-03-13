import { expect, test, describe, beforeEach, afterEach } from "bun:test";

describe("encryption", () => {
  const originalEnv = process.env.ENCRYPTION_KEY;
  let encrypt: any;
  let decrypt: any;

  beforeEach(() => {
    // Set a dummy 32-byte key for tests
    process.env.ENCRYPTION_KEY = "12345678901234567890123456789012";

    // Dynamically require the module so that if it reads ENCRYPTION_KEY at module scope,
    // it will pick up the test key.
    delete require.cache[require.resolve("./encryption")];
    const mod = require("./encryption");
    encrypt = mod.encrypt;
    decrypt = mod.decrypt;
  });

  afterEach(() => {
    // Restore original env
    if (originalEnv) {
      process.env.ENCRYPTION_KEY = originalEnv;
    } else {
      delete process.env.ENCRYPTION_KEY;
    }
  });

  describe("encrypt utility", () => {
    test("should encrypt a string so that output is different from input", () => {
      const plainText = "Hello, world!";
      const encrypted = encrypt(plainText);

      expect(encrypted).toBeDefined();
      expect(typeof encrypted).toBe("string");
      expect(encrypted).not.toBe(plainText);
      expect(encrypted.length).toBeGreaterThan(plainText.length);
    });

    test("should produce different ciphertexts for the same input (random IV)", () => {
      const plainText = "Secret message";
      const encrypted1 = encrypt(plainText);
      const encrypted2 = encrypt(plainText);

      expect(encrypted1).not.toBe(encrypted2);
    });

    test("should throw an error if ENCRYPTION_KEY is not set", () => {
      // Temporarily remove key to trigger error
      delete process.env.ENCRYPTION_KEY;

      // Clear cache to simulate a fresh import where the environment variable is missing
      delete require.cache[require.resolve("./encryption")];
      const mod = require("./encryption");

      // We do not check the EXACT error string to avoid mismatches
      // between the GCM implementation and the provided snippet
      expect(() => mod.encrypt("test")).toThrow();
    });
  });

  describe("decrypt utility", () => {
    test("should successfully decrypt an encrypted string back to original input", () => {
      const plainText = "This is a highly secret message!";
      const encrypted = encrypt(plainText);
      const decrypted = decrypt(encrypted);

      expect(decrypted).toBe(plainText);
    });
  });
});
