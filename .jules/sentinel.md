## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.

## 2025-02-14 - Incomplete Session Invalidation on Password Change
**Vulnerability:** A user changing their password does not invalidate other active sessions for that user. This creates a concurrent session vulnerability where a compromised session remains active even after the user changes their password to secure their account.
**Learning:** Password update operations must be coupled with session invalidation to be fully effective.
**Prevention:** When modifying critical authentication credentials like passwords, explicitly invalidate all other existing sessions for that user (e.g., using `prisma.session.deleteMany`) to prevent account takeover via compromised old sessions. Ensure this is wrapped in a `prisma.$transaction` to maintain atomicity.
