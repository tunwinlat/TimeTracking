import { expect, test, describe, beforeEach } from 'bun:test';
import { loginRateLimiter } from './rate-limiter';

describe('loginRateLimiter', () => {
  beforeEach(() => {
    // Clear the memory limiter before each test to ensure tests are isolated
    // Note: RateLimiterMemory doesn't have a clear() method directly exposed on the instance in the same way,
    // but we can clear its internal storage or just use a different key for each test
  });

  test('allows up to 5 requests', async () => {
    const key = 'test_user_1';

    // First 5 requests should consume points successfully
    for (let i = 0; i < 5; i++) {
      const res = await loginRateLimiter.consume(key);
      expect(res.remainingPoints).toBe(4 - i);
    }
  });

  test('blocks the 6th request within the duration', async () => {
    const key = 'test_user_2';

    // Consume 5 points
    for (let i = 0; i < 5; i++) {
      await loginRateLimiter.consume(key);
    }

    // 6th request should throw a RateLimiterRes object indicating a block
    let blocked = false;
    try {
      await loginRateLimiter.consume(key);
    } catch (rejRes) {
      blocked = true;
      expect(rejRes.remainingPoints).toBe(0);
      expect(rejRes.msBeforeNext).toBeGreaterThan(0);
    }

    expect(blocked).toBe(true);
  });
});
