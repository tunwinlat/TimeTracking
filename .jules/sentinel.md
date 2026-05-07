## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.
## 2026-05-07 - Missing Session Invalidation on Password Change
**Vulnerability:** Changing a user's password did not invalidate their existing active sessions.
**Learning:** Failing to explicitly clear existing sessions on password change creates a vulnerability where an attacker with a hijacked old session could maintain account access even after the legitimate user changes their password.
**Prevention:** Always use a database transaction to atomically update the password and delete old sessions.
