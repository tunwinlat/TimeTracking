## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.
## 2024-05-24 - Race Condition in Setup API
**Vulnerability:** Concurrent POST requests to `/api/auth/setup` could bypass the `count === 0` check, allowing multiple users to be created as administrators, which breaks the initial single-admin assumption.
**Learning:** Checking the state (like the number of users) and then modifying the state asynchronously without an explicit lock or a database transaction allows race conditions in Next.js API routes when processing multiple parallel requests.
**Prevention:** Use `prisma.$transaction` to ensure atomic checks and creation logic (check the count and create the user within the same transaction closure) or rely on unique constraints to prevent concurrent duplicate creations during setup.
