## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.
## 2025-05-11 - Atomic Session Revocation on Password Change
**Vulnerability:** Changing a password did not invalidate other active sessions, leaving previously compromised or shared-device sessions active (Session Fixation/Account Takeover risk).
**Learning:** When invalidating sessions alongside a credential update, both operations must be wrapped in a Prisma `$transaction` to ensure atomicity. Otherwise, a database failure during the session deletion could leave the user with a new password but old sessions still active.
**Prevention:** Always use `prisma.$transaction` when performing multiple critical security state changes (like credential updates and token revocations) that must succeed or fail together.
