## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.

## 2025-02-14 - Time-of-Check to Time-of-Use (TOCTOU) in User Creation
**Vulnerability:** A race condition existed in `/api/admin/users/route.ts` and `/api/auth/setup/route.ts` where the existence check for a username/email was separate from the creation logic, allowing concurrent requests to bypass the unique constraint if executed simultaneously.
**Learning:** Fixing this required wrapping the strict check and creation in a `prisma.$transaction`. However, because `hashPassword` (bcrypt) is CPU-intensive, moving it inside the transaction could lead to CPU DoS or lock contention.
**Prevention:** To prevent TOCTOU without causing CPU DoS, use a three-step pattern for creation endpoints: 1) Fast path existence check, 2) Expensive hashing, 3) Strict existence check and creation wrapped in a `prisma.$transaction`.
