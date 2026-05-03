## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.

## 2025-02-14 - Session Invalidation on Password Change
**Vulnerability:** Changing a password did not invalidate existing sessions, meaning if an attacker had a stolen session, changing the password wouldn't kick them out. Furthermore, the change-password route was missing from strict rate-limiting.
**Learning:** Always explicitly delete existing sessions (`prisma.session.deleteMany`) when critical auth credentials (like passwords) are modified. Ensure all auth routes are included in rate limiter strict paths.
**Prevention:** Include a session invalidation step in any password reset or update flow, and review `middleware.ts` whenever adding a new authentication-related endpoint.
