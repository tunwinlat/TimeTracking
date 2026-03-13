import { RateLimiterMemory } from 'rate-limiter-flexible'

export const loginRateLimiter = new RateLimiterMemory({
  points: 5, // 5 requests
  duration: 60 * 15, // per 15 minutes
});

// IP-based rate limiter for login: 20 attempts per 15 minutes
export const loginIpRateLimiter = new RateLimiterMemory({
  keyPrefix: 'login_ip',
  points: 20,
  duration: 60 * 15, // per 15 minutes
})

// General API rate limiter: 100 requests per minute per IP
export const apiRateLimiter = new RateLimiterMemory({
  keyPrefix: 'api_general',
  points: 100,
  duration: 60, // per minute
})

// Stricter rate limiter for sensitive endpoints: 10 requests per minute
export const strictRateLimiter = new RateLimiterMemory({
  keyPrefix: 'api_strict',
  points: 10,
  duration: 60, // per minute
})
