## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.

## 2025-02-14 - Session Fixation on Password Update
**Vulnerability:** When a user's password was changed (either by themselves or an admin), their existing sessions were not invalidated. An attacker with a stolen session token would maintain access even after the password change.
**Learning:** Updating critical credentials does not automatically invalidate active session tokens when using a custom session store in a database.
**Prevention:** Always explicitly delete existing sessions associated with a user when updating their authentication credentials (like passwords). Wrap both the credential update and session deletion in a `prisma.$transaction` array to ensure atomicity.
