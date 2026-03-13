// @ts-expect-error bun:test is only available in bun environments
import { describe, it, expect, mock, beforeEach } from "bun:test";
import { POST } from "./route";
import type { NextRequest } from "next/server";

// Mock the NextRequest
class MockNextRequest {
  public method = "POST";
  public url = "http://localhost/api/auth/login";
  private bodyData: unknown;
  public headers = new Map<string, string>();
  public cookies = {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    get: mock((name: string) => undefined)
  };

  constructor(body: unknown, headers: Record<string, string> = {}) {
    this.bodyData = body;
    for (const [key, value] of Object.entries(headers)) {
      this.headers.set(key, value);
    }
  }

  async json() {
    return this.bodyData;
  }
}

// Global mocks
mock.module("next/server", () => {
  return {
    NextRequest: MockNextRequest,
    NextResponse: {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      json: (body: unknown, init?: any) => {
        return {
          status: init?.status ?? 200,
          body,
          cookies: {
            // eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any
            set: mock((name: string, value: string, options: any) => {})
          }
        };
      }
    }
  };
});

mock.module("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: mock()
    }
  }
}));

mock.module("@/lib/auth", () => ({
  verifyPassword: mock(),
  createSession: mock(),
  deleteSession: mock()
}));

mock.module("@/lib/rate-limiter", () => ({
  loginRateLimiter: {
    consume: mock(),
    delete: mock()
  },
  loginIpRateLimiter: {
    consume: mock()
  }
}));

describe("POST /api/auth/login", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let prisma: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let auth: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let rateLimiter: any;

  beforeEach(async () => {
    // Reset all mock counters and return values
    prisma = await import("@/lib/db").then(m => m.prisma);
    auth = await import("@/lib/auth");
    rateLimiter = await import("@/lib/rate-limiter");

    prisma.user.findUnique.mockReset();
    auth.verifyPassword.mockReset();
    auth.createSession.mockReset();
    auth.deleteSession.mockReset();
    rateLimiter.loginRateLimiter.consume.mockReset();
    rateLimiter.loginRateLimiter.delete.mockReset();
    rateLimiter.loginIpRateLimiter.consume.mockReset();
  });

  it("should return 429 if IP rate limit is exceeded", async () => {
    rateLimiter.loginIpRateLimiter.consume.mockRejectedValueOnce(new Error("Rate limit exceeded"));

    const req = new MockNextRequest({ username: "test", password: "password" });
    const res = await POST(req as unknown as NextRequest);

    expect(res.status).toBe(429);
    expect(res.body).toEqual({ error: "Too many requests from this IP. Please try again later." });
  });

  it("should return 400 for invalid input", async () => {
    // Missing password
    const req = new MockNextRequest({ username: "test" });
    const res = await POST(req as unknown as NextRequest);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Invalid input" });
  });

  it("should return 429 if username rate limit is exceeded", async () => {
    rateLimiter.loginRateLimiter.consume.mockRejectedValueOnce(new Error("Rate limit exceeded"));

    const req = new MockNextRequest({ username: "test", password: "password" });
    const res = await POST(req as unknown as NextRequest);

    expect(res.status).toBe(429);
    expect(res.body).toEqual({ error: "Too many failed attempts. Please try again later." });
  });

  it("should return 401 if user does not exist", async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);
    auth.verifyPassword.mockResolvedValueOnce(false); // DUMMY_HASH comparison

    const req = new MockNextRequest({ username: "nonexistent", password: "password" });
    const res = await POST(req as unknown as NextRequest);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Invalid credentials" });
  });

  it("should return 401 if user is inactive", async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: "1",
      username: "test",
      passwordHash: "hash",
      isActive: false
    });
    auth.verifyPassword.mockResolvedValueOnce(true);

    const req = new MockNextRequest({ username: "test", password: "password" });
    const res = await POST(req as unknown as NextRequest);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Invalid credentials" });
  });

  it("should return 401 if password is incorrect", async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: "1",
      username: "test",
      passwordHash: "hash",
      isActive: true
    });
    auth.verifyPassword.mockResolvedValueOnce(false);

    const req = new MockNextRequest({ username: "test", password: "wrongpassword" });
    const res = await POST(req as unknown as NextRequest);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Invalid credentials" });
  });

  it("should return 200 and set session cookie on successful login", async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: "user123",
      username: "testuser",
      email: "test@example.com",
      passwordHash: "hash",
      isActive: true,
      isAdmin: false
    });
    auth.verifyPassword.mockResolvedValueOnce(true);
    auth.createSession.mockResolvedValueOnce("session_token_123");

    const req = new MockNextRequest({ username: "testuser", password: "correctpassword" }, { "x-forwarded-proto": "https" });
    const res = await POST(req as unknown as NextRequest);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: {
        id: "user123",
        username: "testuser",
        email: "test@example.com",
        isAdmin: false
      }
    });

    expect(rateLimiter.loginRateLimiter.delete).toHaveBeenCalledWith("testuser");
    expect(auth.createSession).toHaveBeenCalledWith("user123");
    expect(res.cookies.set).toHaveBeenCalledWith(
      "session-token",
      "session_token_123",
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: "none",
        path: "/"
      })
    );
  });

  it("should delete existing session token if present", async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: "user123",
      username: "testuser",
      passwordHash: "hash",
      isActive: true,
      isAdmin: false
    });
    auth.verifyPassword.mockResolvedValueOnce(true);
    auth.createSession.mockResolvedValueOnce("new_session_token");

    const req = new MockNextRequest({ username: "testuser", password: "correctpassword" });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    req.cookies.get = mock((name: string) => {
      if (name === "session-token") return { value: "old_session_token" };
      return undefined;
    });

    const res = await POST(req as unknown as NextRequest);

    expect(res.status).toBe(200);
    expect(auth.deleteSession).toHaveBeenCalledWith("old_session_token");
  });
});
