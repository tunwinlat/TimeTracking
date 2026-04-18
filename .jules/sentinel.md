## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.

## 2024-04-18 - [Add Rate Limiting to Admin Endpoints]
**Vulnerability:** The change password API (`/api/auth/change-password/route.ts`) is missing strict rate limits, making it susceptible to brute-forcing.
**Learning:** In Next.js middleware, ensure that sensitive and high-computation endpoints are explicitly matched for stricter rate limit rules.
**Prevention:** Regularly audit `middleware.ts` to ensure that any new sensitive endpoints (e.g. setup, change password) are properly added to the `strictPaths` array for rate limiting.
