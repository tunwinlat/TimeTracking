import { describe, expect, test } from "bun:test";
import {
  isExternalUrl,
  loginSchema,
  registerSchema,
  createUserSchema,
  updateUserSchema,
  changePasswordSchema,
  taskSchema,
  updateTaskSchema,
  craftConfigSchema,
  dateStringSchema
} from "./validation";

describe("isExternalUrl", () => {
  test("should block local IP addresses and hostnames", () => {
    expect(isExternalUrl("http://localhost:3000")).toBe(false);
    expect(isExternalUrl("http://127.0.0.1")).toBe(false);
    expect(isExternalUrl("http://127.0.0.2")).toBe(false);
    expect(isExternalUrl("http://127.1.2.3")).toBe(false);
    expect(isExternalUrl("http://0.0.0.0")).toBe(false);
    expect(isExternalUrl("http://[::1]")).toBe(false);
    expect(isExternalUrl("http://[::]")).toBe(false);
    // IPv4-mapped IPv6 loopbacks
    expect(isExternalUrl("http://[::ffff:127.0.0.1]")).toBe(false);
    expect(isExternalUrl("http://[::ffff:127.1.0.1]")).toBe(false);
    expect(isExternalUrl("http://[::ffff:7f00:1]")).toBe(false);
    expect(isExternalUrl("http://[::ffff:7f01:1]")).toBe(false);
    expect(isExternalUrl("http://[::127.0.0.1]")).toBe(false); // IPv4-compatible IPv6 loopback
    expect(isExternalUrl("http://[0:0:0:0:0:ffff:127.0.0.1]")).toBe(false); // expanded IPv4-mapped IPv6 loopback
    expect(isExternalUrl("http://[::ffff:127.1.1.1]")).toBe(false); // IPv4-mapped IPv6 loopback
    expect(isExternalUrl("http://[0:0:0:0:0:ffff:7f00:1]")).toBe(false); // normalized expanded IPv4-mapped IPv6 loopback
    expect(isExternalUrl("http://[::ffff:0.0.0.0]")).toBe(false);
    expect(isExternalUrl("http://[::ffff:0:0]")).toBe(false);
  });

  test("should block private network IP addresses", () => {
    expect(isExternalUrl("http://10.0.0.1")).toBe(false);
    expect(isExternalUrl("http://192.168.1.1")).toBe(false);
    expect(isExternalUrl("http://172.16.0.1")).toBe(false);
    expect(isExternalUrl("http://172.31.255.255")).toBe(false);
    expect(isExternalUrl("http://169.254.169.254")).toBe(false); // Cloud metadata
    // IPv4-mapped IPv6 private networks
    expect(isExternalUrl("http://[::ffff:10.0.0.1]")).toBe(false);
    expect(isExternalUrl("http://[::ffff:a00:1]")).toBe(false); // 10.0.0.1 in hex
    expect(isExternalUrl("http://[::ffff:127.1.2.3]")).toBe(false);
    expect(isExternalUrl("http://[::ffff:7f01:203]")).toBe(false); // 127.1.2.3 in hex
    expect(isExternalUrl("http://[::ffff:0a00:1]")).toBe(false);
    expect(isExternalUrl("http://[::ffff:192.168.0.1]")).toBe(false);
    expect(isExternalUrl("http://[::ffff:c0a8:1]")).toBe(false); // 192.168.0.1 in hex
    expect(isExternalUrl("http://[::ffff:169.254.169.254]")).toBe(false);
    expect(isExternalUrl("http://[::ffff:a9fe:a9fe]")).toBe(false); // 169.254.169.254 in hex
    expect(isExternalUrl("http://[::ffff:172.16.0.1]")).toBe(false);
    expect(isExternalUrl("http://[::ffff:ac10:1]")).toBe(false); // 172.16.0.1 in hex
  });

  test("should block internal domain suffixes", () => {
    expect(isExternalUrl("http://my-server.local")).toBe(false);
    expect(isExternalUrl("http://my-server.internal")).toBe(false);
  });

  test("should allow public external URLs", () => {
    expect(isExternalUrl("https://api.craft.do")).toBe(true);
    expect(isExternalUrl("https://google.com")).toBe(true);
    expect(isExternalUrl("http://93.184.216.34")).toBe(true); // Example.com IP
    expect(isExternalUrl("http://[::ffff:172.32.0.1]")).toBe(true); // External IP just outside the 172.16-31 range
    expect(isExternalUrl("http://[::ffff:ac20:1]")).toBe(true); // Same, but in hex
  });
});

describe("Validation Schemas", () => {

  describe("loginSchema", () => {
    test("valid payload", () => {
      const result = loginSchema.safeParse({ username: "john", password: "password123" });
      expect(result.success).toBe(true);
    });

    test("invalid - missing fields", () => {
      const result = loginSchema.safeParse({});
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.length).toBe(2);
      }
    });

    test("invalid - empty strings", () => {
      const result = loginSchema.safeParse({ username: "", password: "" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(e => e.message === "Username is required")).toBe(true);
        expect(result.error.issues.some(e => e.message === "Password is required")).toBe(true);
      }
    });
  });

  describe("passwordSchema (indirectly tested via registerSchema)", () => {
    test("valid strong password", () => {
      const result = registerSchema.safeParse({
        username: "john",
        email: "john@example.com",
        password: "StrongPassword1!"
      });
      expect(result.success).toBe(true);
    });

    test("invalid - too short", () => {
      const result = registerSchema.safeParse({
        username: "john",
        email: "john@example.com",
        password: "Str1!"
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(e => e.message === "Password must be at least 8 characters")).toBe(true);
      }
    });

    test("invalid - no uppercase", () => {
      const result = registerSchema.safeParse({
        username: "john",
        email: "john@example.com",
        password: "weakpassword1!"
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(e => e.message === "Password must contain at least one uppercase letter")).toBe(true);
      }
    });

    test("invalid - no lowercase", () => {
      const result = registerSchema.safeParse({
        username: "john",
        email: "john@example.com",
        password: "WEAKPASSWORD1!"
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(e => e.message === "Password must contain at least one lowercase letter")).toBe(true);
      }
    });

    test("invalid - no number", () => {
      const result = registerSchema.safeParse({
        username: "john",
        email: "john@example.com",
        password: "StrongPassword!"
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(e => e.message === "Password must contain at least one number")).toBe(true);
      }
    });

    test("invalid - no special character", () => {
      const result = registerSchema.safeParse({
        username: "john",
        email: "john@example.com",
        password: "StrongPassword1"
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(e => e.message === "Password must contain at least one special character")).toBe(true);
      }
    });
  });

  describe("registerSchema", () => {
    test("invalid email", () => {
      const result = registerSchema.safeParse({
        username: "john",
        email: "invalid-email",
        password: "StrongPassword1!"
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(e => e.message === "Invalid email address")).toBe(true);
      }
    });

    test("username too short", () => {
      const result = registerSchema.safeParse({
        username: "jo",
        email: "john@example.com",
        password: "StrongPassword1!"
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(e => e.message === "Username must be at least 3 characters")).toBe(true);
      }
    });
  });

  describe("createUserSchema", () => {
    test("valid with isAdmin", () => {
      const result = createUserSchema.safeParse({
        username: "admin",
        email: "admin@example.com",
        password: "StrongPassword1!",
        isAdmin: true
      });
      expect(result.success).toBe(true);
    });

    test("valid without isAdmin", () => {
      const result = createUserSchema.safeParse({
        username: "user",
        email: "user@example.com",
        password: "StrongPassword1!"
      });
      expect(result.success).toBe(true);
    });
  });

  describe("updateUserSchema", () => {
    test("valid partial update", () => {
      const result = updateUserSchema.safeParse({
        username: "newname",
        isActive: false
      });
      expect(result.success).toBe(true);
    });

    test("invalid partial update (bad email)", () => {
      const result = updateUserSchema.safeParse({
        email: "bad-email"
      });
      expect(result.success).toBe(false);
    });
  });

  describe("changePasswordSchema", () => {
    test("valid change", () => {
      const result = changePasswordSchema.safeParse({
        currentPassword: "oldpassword",
        newPassword: "StrongPassword2!"
      });
      expect(result.success).toBe(true);
    });

    test("invalid missing currentPassword", () => {
      const result = changePasswordSchema.safeParse({
        currentPassword: "",
        newPassword: "StrongPassword2!"
      });
      expect(result.success).toBe(false);
    });
  });

  describe("taskSchema", () => {
    test("valid task", () => {
      const result = taskSchema.safeParse({ title: "My Task" });
      expect(result.success).toBe(true);
    });

    test("invalid missing title", () => {
      const result = taskSchema.safeParse({ title: "" });
      expect(result.success).toBe(false);
    });

    test("invalid title too long", () => {
      const result = taskSchema.safeParse({ title: "a".repeat(101) });
      expect(result.success).toBe(false);
    });
  });

  describe("updateTaskSchema", () => {
    test("valid partial update", () => {
      const result = updateTaskSchema.safeParse({
        notes: "Some notes",
        totalDuration: 100,
        pauseOnSwitch: true
      });
      expect(result.success).toBe(true);
    });

    test("invalid duration negative", () => {
      const result = updateTaskSchema.safeParse({ totalDuration: -1 });
      expect(result.success).toBe(false);
    });

    test("valid dates", () => {
      const result = updateTaskSchema.safeParse({
        startedAt: new Date().toISOString(),
        endedAt: new Date().toISOString()
      });
      expect(result.success).toBe(true);
    });

    test("invalid dates", () => {
      const result = updateTaskSchema.safeParse({
        startedAt: "invalid-date",
        endedAt: "invalid-date"
      });
      expect(result.success).toBe(false);
    });
  });

  describe("craftConfigSchema", () => {
    test("valid config with empty url", () => {
      const result = craftConfigSchema.safeParse({
        apiUrl: "",
        isActive: false
      });
      expect(result.success).toBe(true);
    });

    test("valid config with proper url", () => {
      const result = craftConfigSchema.safeParse({
        apiUrl: "https://api.craft.do",
        apiKey: "secret",
        folderId: "folder123",
        isActive: true
      });
      expect(result.success).toBe(true);
    });

    test("invalid url", () => {
      const result = craftConfigSchema.safeParse({
        apiUrl: "not-a-url",
        isActive: true
      });
      expect(result.success).toBe(false);
    });
  });

  describe("dateStringSchema", () => {
    test("valid date string", () => {
      const result = dateStringSchema.safeParse("2024-03-15");
      expect(result.success).toBe(true);
    });

    test("invalid date format", () => {
      const result = dateStringSchema.safeParse("03/15/2024");
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe("Invalid date format. Use YYYY-MM-DD");
      }
    });

    test("invalid date missing parts", () => {
      const result = dateStringSchema.safeParse("2024-03");
      expect(result.success).toBe(false);
    });

    test("invalid date with extra characters", () => {
      const result = dateStringSchema.safeParse("2024-03-15T00:00:00Z");
      expect(result.success).toBe(false);
    });
  });

});
