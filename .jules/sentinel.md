## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.

## 2025-05-04 - Session Invalidation on Password Change
**Vulnerability:** When a user changed their password or an admin updated a user's password, existing sessions were not invalidated, leaving the account vulnerable to takeover if an attacker possessed an active session token.
**Learning:** Updating a password hash in the database is not sufficient to secure an account; it does not automatically revoke valid JWTs or session tokens stored elsewhere unless explicitly handled.
**Prevention:** Always explicitly delete or invalidate all other active sessions for a user when their password or critical authentication credentials are changed. Wrap the password update and session deletion in a transaction (`prisma.$transaction`) to ensure atomic execution.
