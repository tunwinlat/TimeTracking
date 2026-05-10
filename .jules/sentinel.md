## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.
## 2025-02-14 - Session Invalidation on Password Change
**Vulnerability:** When a user or admin changed a password, existing sessions remained active, allowing hijacked sessions to persist.
**Learning:** Prisma's `$transaction` array can safely combine a `user.update` and a `session.deleteMany` to ensure atomicity when revoking sessions upon credential rotation.
**Prevention:** Always pair credential updates with an explicit session invalidation step wrapped in a transaction.
